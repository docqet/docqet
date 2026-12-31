package sqlite

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"github.com/docqet/docqet/api/internal/repositories"
)

// FeedbackRepository keeps feedback in SQLite.
type FeedbackRepository struct {
	db *sql.DB
}

var _ repositories.FeedbackRepository = (*FeedbackRepository)(nil)

// NewFeedbackRepository returns a FeedbackRepository on db.
func NewFeedbackRepository(db *sql.DB) *FeedbackRepository {
	return &FeedbackRepository{db: db}
}

// Create stores f, with its files, whose objects are already stored.
func (r *FeedbackRepository) Create(ctx context.Context, f repositories.Feedback) error {
	metadata, err := json.Marshal(nonNil(f.Metadata))
	if err != nil {
		return err
	}
	docs, err := json.Marshal(nonNil(f.Docs))
	if err != nil {
		return err
	}
	// With no error it's null, not JSON's own null.
	var details *string
	if f.Error != nil {
		data, err := json.Marshal(f.Error)
		if err != nil {
			return err
		}
		text := string(data)
		details = &text
	}
	q := on(ctx, r.db)
	_, err = q.ExecContext(ctx, `
		INSERT INTO feedback (id, product, project, type, words, summary, page, address, user_id, from_team, metadata, docs, group_id, closed, given_at, update_id, email, can_be_emailed, error)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?, ?, ?, ?)`,
		f.ID, f.Project.Product, f.Project.Project, f.Type, f.Words, f.Summary, f.Page, f.Address, f.User, f.FromTeam,
		string(metadata), string(docs), formatTime(f.GivenAt), f.Update, f.Email, f.CanBeEmailed, details)
	if err != nil {
		return err
	}
	for i, file := range f.Files {
		_, err := q.ExecContext(ctx, `INSERT INTO feedback_files (feedback_id, object_id, position) VALUES (?, ?, ?)`, f.ID, file.ID, i)
		if err != nil {
			return err
		}
	}
	return nil
}

const selectFeedback = `
	SELECT f.id, f.product, f.project, f.type, f.words, f.summary, f.page, f.address, f.user_id, f.from_team, f.metadata, f.docs, f.closed, f.given_at, f.update_id, f.email, f.can_be_emailed, f.error, g.id, g.name
	FROM feedback AS f LEFT JOIN feedback_groups AS g ON g.id = f.group_id`

// List returns a product's feedback, newest first.
func (r *FeedbackRepository) List(ctx context.Context, product string) ([]repositories.Feedback, error) {
	files, err := r.files(ctx, `f.product = ?`, product)
	if err != nil {
		return nil, err
	}
	rows, err := on(ctx, r.db).QueryContext(ctx, selectFeedback+` WHERE f.product = ? ORDER BY f.given_at DESC, f.id DESC`, product)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var all []repositories.Feedback
	for rows.Next() {
		f, err := scanFeedback(rows)
		if err != nil {
			return nil, err
		}
		f.Files = files[f.ID]
		all = append(all, f)
	}
	return all, rows.Err()
}

// Get returns a piece of a product's feedback, or repositories.ErrNotFound.
func (r *FeedbackRepository) Get(ctx context.Context, product, id string) (repositories.Feedback, error) {
	f, err := scanFeedback(on(ctx, r.db).QueryRowContext(ctx, selectFeedback+` WHERE f.product = ? AND f.id = ?`, product, id))
	if errors.Is(err, sql.ErrNoRows) {
		return f, repositories.ErrNotFound
	}
	if err != nil {
		return f, err
	}
	files, err := r.files(ctx, `f.id = ?`, id)
	f.Files = files[id]
	return f, err
}

// Update stores what the team can change of f.
func (r *FeedbackRepository) Update(ctx context.Context, f repositories.Feedback) error {
	docs, err := json.Marshal(nonNil(f.Docs))
	if err != nil {
		return err
	}
	var group *string
	if f.Group != nil {
		group = &f.Group.ID
	}
	_, err = on(ctx, r.db).ExecContext(ctx, `UPDATE feedback SET type = ?, summary = ?, docs = ?, group_id = ?, closed = ? WHERE id = ?`,
		f.Type, f.Summary, string(docs), group, f.Closed, f.ID)
	return err
}

// Delete deletes a piece of feedback, letting go of its files, whose objects
// stay.
func (r *FeedbackRepository) Delete(ctx context.Context, id string) error {
	q := on(ctx, r.db)
	if _, err := q.ExecContext(ctx, `DELETE FROM feedback_files WHERE feedback_id = ?`, id); err != nil {
		return err
	}
	_, err := q.ExecContext(ctx, `DELETE FROM feedback WHERE id = ?`, id)
	return err
}

// CreateGroup stores a product's group, with nothing in it.
func (r *FeedbackRepository) CreateGroup(ctx context.Context, product string, g repositories.FeedbackGroup) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `INSERT INTO feedback_groups (id, product, name) VALUES (?, ?, ?)`, g.ID, product, g.Name)
	return err
}

// GetGroup returns a product's group, or repositories.ErrNotFound.
func (r *FeedbackRepository) GetGroup(ctx context.Context, product, id string) (repositories.FeedbackGroup, error) {
	var g repositories.FeedbackGroup
	err := on(ctx, r.db).QueryRowContext(ctx, `SELECT id, name FROM feedback_groups WHERE product = ? AND id = ?`, product, id).Scan(&g.ID, &g.Name)
	if errors.Is(err, sql.ErrNoRows) {
		return g, repositories.ErrNotFound
	}
	return g, err
}

// UpdateGroup stores a group's name.
func (r *FeedbackRepository) UpdateGroup(ctx context.Context, g repositories.FeedbackGroup) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `UPDATE feedback_groups SET name = ? WHERE id = ?`, g.Name, g.ID)
	return err
}

// CountInGroup returns how many pieces are in a group.
func (r *FeedbackRepository) CountInGroup(ctx context.Context, id string) (int, error) {
	var n int
	err := on(ctx, r.db).QueryRowContext(ctx, `SELECT count(*) FROM feedback WHERE group_id = ?`, id).Scan(&n)
	return n, err
}

// DeleteGroup deletes a group, leaving what was in it in none.
func (r *FeedbackRepository) DeleteGroup(ctx context.Context, id string) error {
	q := on(ctx, r.db)
	if _, err := q.ExecContext(ctx, `UPDATE feedback SET group_id = NULL WHERE group_id = ?`, id); err != nil {
		return err
	}
	_, err := q.ExecContext(ctx, `DELETE FROM feedback_groups WHERE id = ?`, id)
	return err
}

// files returns the files on the feedback where picks, by the feedback's ID.
// where is never made from input.
func (r *FeedbackRepository) files(ctx context.Context, where string, arg any) (map[string][]repositories.Object, error) {
	rows, err := on(ctx, r.db).QueryContext(ctx, `
		SELECT a.feedback_id, `+objectColumns+`
		FROM feedback_files AS a JOIN feedback AS f ON f.id = a.feedback_id JOIN objects AS o ON o.id = a.object_id
		WHERE `+where+` ORDER BY a.feedback_id, a.position`, arg)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	files := map[string][]repositories.Object{}
	for rows.Next() {
		var feedback string
		file, err := scanObject(rows, &feedback)
		if err != nil {
			return nil, err
		}
		files[feedback] = append(files[feedback], file)
	}
	return files, rows.Err()
}

func scanFeedback(row interface{ Scan(dest ...any) error }) (repositories.Feedback, error) {
	var (
		f                       repositories.Feedback
		metadata, docs, givenAt string
		groupID, groupName      *string
		details                 *string
	)
	err := row.Scan(&f.ID, &f.Project.Product, &f.Project.Project, &f.Type, &f.Words, &f.Summary, &f.Page, &f.Address, &f.User, &f.FromTeam,
		&metadata, &docs, &f.Closed, &givenAt, &f.Update, &f.Email, &f.CanBeEmailed, &details, &groupID, &groupName)
	if err != nil {
		return f, err
	}
	if groupID != nil && groupName != nil {
		f.Group = &repositories.FeedbackGroup{ID: *groupID, Name: *groupName}
	}
	if err := json.Unmarshal([]byte(metadata), &f.Metadata); err != nil {
		return f, err
	}
	if err := json.Unmarshal([]byte(docs), &f.Docs); err != nil {
		return f, err
	}
	if details != nil {
		if err := json.Unmarshal([]byte(*details), &f.Error); err != nil {
			return f, err
		}
	}
	f.GivenAt, err = time.Parse(time.RFC3339Nano, givenAt)
	return f, err
}
