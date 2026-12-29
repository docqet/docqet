package sqlite

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"github.com/docqet/docqet/api/internal/repositories"
)

// UpdateRepository keeps updates and releases in SQLite.
type UpdateRepository struct {
	db *sql.DB
}

var _ repositories.UpdateRepository = (*UpdateRepository)(nil)

// NewUpdateRepository returns an UpdateRepository on db.
func NewUpdateRepository(db *sql.DB) *UpdateRepository {
	return &UpdateRepository{db: db}
}

// Create stores u, with no files.
func (r *UpdateRepository) Create(ctx context.Context, u repositories.Update) error {
	docs, answers, commits, err := listsOf(u)
	if err != nil {
		return err
	}
	_, err = on(ctx, r.db).ExecContext(ctx, `
		INSERT INTO updates (id, product, project, kind, title, body, docs, answers, asked_for, commits, when_live, release_id, drafted_by, published_by, created_at, published_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		u.ID, u.Project.Product, u.Project.Project, u.Kind, u.Title, u.Body, docs, answers, u.AskedFor, commits, u.PublishWhenLive,
		orNull(u.Release), u.DraftedBy, u.PublishedBy, formatTime(u.CreatedAt), timeOrNull(u.PublishedAt))
	return err
}

const selectUpdate = `
	SELECT id, product, project, kind, title, body, docs, answers, asked_for, commits, when_live, release_id, drafted_by, published_by, created_at, published_at
	FROM updates`

const newestFirst = ` ORDER BY coalesce(published_at, created_at) DESC, id DESC`

// List returns a product's updates, newest first, without their files' bodies.
func (r *UpdateRepository) List(ctx context.Context, product string) ([]repositories.Update, error) {
	files, err := r.files(ctx, `u.product = ?`, product)
	if err != nil {
		return nil, err
	}
	rows, err := on(ctx, r.db).QueryContext(ctx, selectUpdate+` WHERE product = ?`+newestFirst, product)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var all []repositories.Update
	for rows.Next() {
		u, err := scanUpdate(rows)
		if err != nil {
			return nil, err
		}
		u.Files = files[u.ID]
		all = append(all, u)
	}
	return all, rows.Err()
}

// Get returns one of a product's updates, without its files' bodies, or
// repositories.ErrNotFound.
func (r *UpdateRepository) Get(ctx context.Context, product, id string) (repositories.Update, error) {
	u, err := scanUpdate(on(ctx, r.db).QueryRowContext(ctx, selectUpdate+` WHERE product = ? AND id = ?`, product, id))
	if errors.Is(err, sql.ErrNoRows) {
		return u, repositories.ErrNotFound
	}
	if err != nil {
		return u, err
	}
	files, err := r.files(ctx, `u.id = ?`, id)
	u.Files = files[id]
	return u, err
}

// Update stores everything about u but its files and who drafted it when.
func (r *UpdateRepository) Update(ctx context.Context, u repositories.Update) error {
	docs, answers, commits, err := listsOf(u)
	if err != nil {
		return err
	}
	_, err = on(ctx, r.db).ExecContext(ctx, `
		UPDATE updates SET kind = ?, title = ?, body = ?, docs = ?, answers = ?, asked_for = ?, commits = ?, when_live = ?, release_id = ?, published_by = ?, published_at = ?
		WHERE id = ?`,
		u.Kind, u.Title, u.Body, docs, answers, u.AskedFor, commits, u.PublishWhenLive, orNull(u.Release), u.PublishedBy, timeOrNull(u.PublishedAt), u.ID)
	return err
}

// Delete deletes an update and its files.
func (r *UpdateRepository) Delete(ctx context.Context, id string) error {
	q := on(ctx, r.db)
	if _, err := q.ExecContext(ctx, `DELETE FROM update_files WHERE update_id = ?`, id); err != nil {
		return err
	}
	_, err := q.ExecContext(ctx, `DELETE FROM updates WHERE id = ?`, id)
	return err
}

// AddFile stores a file on an update.
func (r *UpdateRepository) AddFile(ctx context.Context, update string, f repositories.UpdateFile) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `
		INSERT INTO update_files (id, update_id, name, description, content_type, size, body)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		f.ID, update, f.Name, f.Description, f.ContentType, f.Size, f.Body)
	return err
}

// GetFile returns a file on an update, with its body, or
// repositories.ErrNotFound.
func (r *UpdateRepository) GetFile(ctx context.Context, update, id string) (repositories.UpdateFile, error) {
	var f repositories.UpdateFile
	err := on(ctx, r.db).QueryRowContext(ctx, `
		SELECT id, name, description, content_type, size, body FROM update_files WHERE update_id = ? AND id = ?`, update, id).
		Scan(&f.ID, &f.Name, &f.Description, &f.ContentType, &f.Size, &f.Body)
	if errors.Is(err, sql.ErrNoRows) {
		return f, repositories.ErrNotFound
	}
	return f, err
}

// DeleteFile deletes a file on an update.
func (r *UpdateRepository) DeleteFile(ctx context.Context, update, id string) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `DELETE FROM update_files WHERE update_id = ? AND id = ?`, update, id)
	return err
}

// CreateRelease stores rel.
func (r *UpdateRepository) CreateRelease(ctx context.Context, rel repositories.Release) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `
		INSERT INTO releases (id, product, project, name, intro, created_at, published_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		rel.ID, rel.Project.Product, rel.Project.Project, rel.Name, rel.Intro, formatTime(rel.CreatedAt), timeOrNull(rel.PublishedAt))
	return err
}

const selectRelease = `SELECT id, product, project, name, intro, created_at, published_at FROM releases`

// ListReleases returns a product's releases, newest first.
func (r *UpdateRepository) ListReleases(ctx context.Context, product string) ([]repositories.Release, error) {
	rows, err := on(ctx, r.db).QueryContext(ctx, selectRelease+` WHERE product = ?`+newestFirst, product)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var all []repositories.Release
	for rows.Next() {
		rel, err := scanRelease(rows)
		if err != nil {
			return nil, err
		}
		all = append(all, rel)
	}
	return all, rows.Err()
}

// GetRelease returns one of a product's releases, or repositories.ErrNotFound.
func (r *UpdateRepository) GetRelease(ctx context.Context, product, id string) (repositories.Release, error) {
	rel, err := scanRelease(on(ctx, r.db).QueryRowContext(ctx, selectRelease+` WHERE product = ? AND id = ?`, product, id))
	if errors.Is(err, sql.ErrNoRows) {
		return rel, repositories.ErrNotFound
	}
	return rel, err
}

// UpdateRelease stores rel's name, introduction and when it was published.
func (r *UpdateRepository) UpdateRelease(ctx context.Context, rel repositories.Release) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `UPDATE releases SET name = ?, intro = ?, published_at = ? WHERE id = ?`,
		rel.Name, rel.Intro, timeOrNull(rel.PublishedAt), rel.ID)
	return err
}

// DeleteRelease deletes a release, leaving its updates in none.
func (r *UpdateRepository) DeleteRelease(ctx context.Context, id string) error {
	q := on(ctx, r.db)
	if _, err := q.ExecContext(ctx, `UPDATE updates SET release_id = NULL WHERE release_id = ?`, id); err != nil {
		return err
	}
	_, err := q.ExecContext(ctx, `DELETE FROM releases WHERE id = ?`, id)
	return err
}

// files returns the files on the updates where picks, by the update's ID, in
// the order they were added, without their bodies. where is never made from
// input.
func (r *UpdateRepository) files(ctx context.Context, where string, arg any) (map[string][]repositories.UpdateFile, error) {
	rows, err := on(ctx, r.db).QueryContext(ctx, `
		SELECT f.update_id, f.id, f.name, f.description, f.content_type, f.size
		FROM update_files AS f JOIN updates AS u ON u.id = f.update_id
		WHERE `+where+` ORDER BY f.id`, arg)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	files := map[string][]repositories.UpdateFile{}
	for rows.Next() {
		var (
			update string
			f      repositories.UpdateFile
		)
		if err := rows.Scan(&update, &f.ID, &f.Name, &f.Description, &f.ContentType, &f.Size); err != nil {
			return nil, err
		}
		files[update] = append(files[update], f)
	}
	return files, rows.Err()
}

func scanUpdate(row interface{ Scan(dest ...any) error }) (repositories.Update, error) {
	var (
		u                               repositories.Update
		docs, answers, commits, created string
		release, published              *string
	)
	err := row.Scan(&u.ID, &u.Project.Product, &u.Project.Project, &u.Kind, &u.Title, &u.Body, &docs, &answers, &u.AskedFor, &commits, &u.PublishWhenLive,
		&release, &u.DraftedBy, &u.PublishedBy, &created, &published)
	if err != nil {
		return u, err
	}
	if release != nil {
		u.Release = *release
	}
	if err := errors.Join(
		json.Unmarshal([]byte(docs), &u.Docs),
		json.Unmarshal([]byte(answers), &u.Answers),
		json.Unmarshal([]byte(commits), &u.Commits),
	); err != nil {
		return u, err
	}
	u.CreatedAt, u.PublishedAt, err = times(created, published)
	return u, err
}

func scanRelease(row interface{ Scan(dest ...any) error }) (repositories.Release, error) {
	var (
		rel       repositories.Release
		created   string
		published *string
	)
	err := row.Scan(&rel.ID, &rel.Project.Product, &rel.Project.Project, &rel.Name, &rel.Intro, &created, &published)
	if err != nil {
		return rel, err
	}
	rel.CreatedAt, rel.PublishedAt, err = times(created, published)
	return rel, err
}

// listsOf is u's lists, each as JSON.
func listsOf(u repositories.Update) (docs, answers, commits string, err error) {
	var out [3]string
	for i, l := range [][]string{u.Docs, u.Answers, u.Commits} {
		data, err := json.Marshal(nonNil(l))
		if err != nil {
			return "", "", "", err
		}
		out[i] = string(data)
	}
	return out[0], out[1], out[2], nil
}

func times(created string, published *string) (time.Time, *time.Time, error) {
	c, err := time.Parse(time.RFC3339Nano, created)
	if err != nil || published == nil {
		return c, nil, err
	}
	p, err := time.Parse(time.RFC3339Nano, *published)
	return c, &p, err
}

func timeOrNull(t *time.Time) *string {
	if t == nil {
		return nil
	}
	s := formatTime(*t)
	return &s
}

func orNull(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}
