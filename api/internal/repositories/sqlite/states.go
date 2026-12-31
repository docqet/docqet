package sqlite

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"time"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/state"
)

// StateRepository keeps applied states in SQLite.
type StateRepository struct {
	db *sql.DB
}

var _ repositories.StateRepository = (*StateRepository)(nil)

// NewStateRepository returns a StateRepository on db.
func NewStateRepository(db *sql.DB) *StateRepository {
	return &StateRepository{db: db}
}

// PutState stores a state's body under its hash, unless one is stored there
// already.
func (r *StateRepository) PutState(ctx context.Context, hash string, body []byte) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `INSERT INTO states (hash, body) VALUES (?, ?) ON CONFLICT (hash) DO NOTHING`, hash, body)
	return err
}

// ListStates returns the state bodies stored under hashes, by hash. One with
// nothing stored under it is left out.
func (r *StateRepository) ListStates(ctx context.Context, hashes []string) (map[string][]byte, error) {
	// In one parameter, since SQLite limits how many there can be.
	list, err := json.Marshal(nonNil(hashes))
	if err != nil {
		return nil, err
	}
	rows, err := on(ctx, r.db).QueryContext(ctx, `SELECT hash, body FROM states WHERE hash IN (SELECT value FROM json_each(?))`, string(list))
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	bodies := make(map[string][]byte, len(hashes))
	for rows.Next() {
		var (
			hash string
			body []byte
		)
		if err := rows.Scan(&hash, &body); err != nil {
			return nil, err
		}
		bodies[hash] = body
	}
	return bodies, rows.Err()
}

// UpsertCommit stores c, replacing what's stored for its project and SHA, but
// for when it was first applied: that settles which of two commits made at the
// same moment is latest, so sending one again can't change it.
// docqet:implements rule:applying-twice-changes-nothing
func (r *StateRepository) UpsertCommit(ctx context.Context, c repositories.AppliedCommit) (bool, error) {
	q := on(ctx, r.db)
	var exists int
	err := q.QueryRowContext(ctx, `SELECT 1 FROM commits WHERE product = ? AND project = ? AND sha = ?`, c.Key.Product, c.Key.Project, c.SHA).Scan(&exists)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return false, err
	}
	parents, err := json.Marshal(nonNil(c.Parents))
	if err != nil {
		return false, err
	}
	_, err = q.ExecContext(ctx, `
		INSERT INTO commits (product, project, sha, parents, committed_at, applied_at, state_hash, indexed_at, indexed_by)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
		ON CONFLICT (product, project, sha) DO UPDATE SET
			parents = excluded.parents, committed_at = excluded.committed_at,
			state_hash = excluded.state_hash,
			indexed_at = excluded.indexed_at, indexed_by = excluded.indexed_by`,
		c.Key.Product, c.Key.Project, c.SHA, string(parents), formatTime(c.CommittedAt), formatTime(c.AppliedAt),
		c.StateHash, c.IndexedAt, c.IndexedBy)
	if err != nil {
		return false, err
	}
	// Worked out from the commits each time, so sending one again with another
	// commit time can't leave it wrong. Of those committed at the same moment, as
	// a rebase does, one that's another's parent isn't the latest, even when it's
	// sent after it, as apply --from can.
	_, err = q.ExecContext(ctx, `
		INSERT INTO latest_commits (product, project, sha)
		SELECT c.product, c.project, c.sha FROM commits c WHERE c.product = ? AND c.project = ?
			AND c.committed_at = (SELECT MAX(committed_at) FROM commits WHERE product = ? AND project = ?)
		ORDER BY EXISTS (SELECT 1 FROM commits child, json_each(child.parents) parent
			WHERE child.product = c.product AND child.project = c.project AND child.committed_at = c.committed_at AND parent.value = c.sha),
			c.applied_at DESC LIMIT 1
		ON CONFLICT (product, project) DO UPDATE SET sha = excluded.sha`, c.Key.Product, c.Key.Project, c.Key.Product, c.Key.Project)
	return exists == 0, err
}

const commitColumns = `product, project, sha, parents, committed_at, applied_at, state_hash, indexed_at, indexed_by`

// GetCommit returns a project's commit, or repositories.ErrNotFound.
func (r *StateRepository) GetCommit(ctx context.Context, project state.ProjectKey, sha string) (repositories.AppliedCommit, error) {
	return scanCommit(on(ctx, r.db).QueryRowContext(ctx,
		`SELECT `+commitColumns+` FROM commits WHERE product = ? AND project = ? AND sha = ?`, project.Product, project.Project, sha))
}

// GetLatestCommit returns a project's most recent commit, as UpsertCommit
// settled it, or repositories.ErrNotFound.
func (r *StateRepository) GetLatestCommit(ctx context.Context, project state.ProjectKey) (repositories.AppliedCommit, error) {
	return scanCommit(on(ctx, r.db).QueryRowContext(ctx,
		`SELECT `+commitColumns+` FROM latest_commits CROSS JOIN commits USING (product, project, sha) WHERE product = ? AND project = ?`, project.Product, project.Project))
}

// ListLatestCommits returns every project's most recent commit, as
// GetLatestCommit has it, by product, then by the project's ID.
func (r *StateRepository) ListLatestCommits(ctx context.Context) ([]repositories.AppliedCommit, error) {
	// CROSS JOIN has SQLite start from latest_commits, never from every commit.
	rows, err := on(ctx, r.db).QueryContext(ctx, `
		SELECT `+commitColumns+` FROM latest_commits CROSS JOIN commits USING (product, project, sha)
		ORDER BY product, project`)
	if err != nil {
		return nil, err
	}
	defer func() { _ = rows.Close() }()
	var commits []repositories.AppliedCommit
	for rows.Next() {
		c, err := scanCommit(rows)
		if err != nil {
			return nil, err
		}
		commits = append(commits, c)
	}
	return commits, rows.Err()
}

// DeleteCommits deletes every commit stored for a project, or returns
// repositories.ErrNotFound when none is.
func (r *StateRepository) DeleteCommits(ctx context.Context, project state.ProjectKey) error {
	if _, err := on(ctx, r.db).ExecContext(ctx, `DELETE FROM latest_commits WHERE product = ? AND project = ?`, project.Product, project.Project); err != nil {
		return err
	}
	result, err := on(ctx, r.db).ExecContext(ctx, `DELETE FROM commits WHERE product = ? AND project = ?`, project.Product, project.Project)
	if err != nil {
		return err
	}
	n, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if n == 0 {
		return repositories.ErrNotFound
	}
	return nil
}

// DeleteUnusedStates deletes every state no commit points at.
func (r *StateRepository) DeleteUnusedStates(ctx context.Context) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `DELETE FROM states WHERE hash NOT IN (SELECT state_hash FROM commits)`)
	return err
}

// scanCommit reads a commit from a row, or from the row rows are at.
func scanCommit(row interface{ Scan(dest ...any) error }) (repositories.AppliedCommit, error) {
	var (
		c                      repositories.AppliedCommit
		parents                string
		committedAt, appliedAt string
	)
	err := row.Scan(&c.Key.Product, &c.Key.Project, &c.SHA, &parents, &committedAt, &appliedAt, &c.StateHash, &c.IndexedAt, &c.IndexedBy)
	if errors.Is(err, sql.ErrNoRows) {
		return c, repositories.ErrNotFound
	}
	if err != nil {
		return c, err
	}
	if err := json.Unmarshal([]byte(parents), &c.Parents); err != nil {
		return c, err
	}
	if c.CommittedAt, err = time.Parse(time.RFC3339Nano, committedAt); err != nil {
		return c, err
	}
	if c.AppliedAt, err = time.Parse(time.RFC3339Nano, appliedAt); err != nil {
		return c, err
	}
	return c, nil
}

// formatTime writes a time so that ordering the text orders the times.
func formatTime(t time.Time) string {
	return t.UTC().Format("2006-01-02T15:04:05.000000000Z")
}

func nonNil[T any](l []T) []T {
	if l == nil {
		return []T{}
	}
	return l
}
