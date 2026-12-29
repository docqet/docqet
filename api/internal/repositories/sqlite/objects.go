package sqlite

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/docqet/docqet/api/internal/repositories"
)

// ObjectRepository keeps the record of each object in SQLite.
type ObjectRepository struct {
	db *sql.DB
}

var _ repositories.ObjectRepository = (*ObjectRepository)(nil)

// NewObjectRepository returns an ObjectRepository on db.
func NewObjectRepository(db *sql.DB) *ObjectRepository {
	return &ObjectRepository{db: db}
}

// Create stores o.
func (r *ObjectRepository) Create(ctx context.Context, o repositories.Object) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `
		INSERT INTO objects (id, product, project, provider, external_reference_id, name, content_type, size, created_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		o.ID, o.Project.Product, o.Project.Project, o.Provider, o.ExternalReferenceID, o.Name, o.ContentType, o.Size, formatTime(o.CreatedAt))
	return err
}

// objectColumns are what scanObject reads of an object, joined as o.
const objectColumns = `o.id, o.product, o.project, o.provider, o.external_reference_id, o.name, o.content_type, o.size, o.created_at`

// Get returns one of a product's objects, or repositories.ErrNotFound.
func (r *ObjectRepository) Get(ctx context.Context, product, id string) (repositories.Object, error) {
	o, err := scanObject(on(ctx, r.db).QueryRowContext(ctx, `SELECT `+objectColumns+` FROM objects AS o WHERE o.product = ? AND o.id = ?`, product, id))
	if errors.Is(err, sql.ErrNoRows) {
		return o, repositories.ErrNotFound
	}
	return o, err
}

// InUse returns whether feedback or an update has an object.
func (r *ObjectRepository) InUse(ctx context.Context, id string) (bool, error) {
	var used bool
	err := on(ctx, r.db).QueryRowContext(ctx, `
		SELECT EXISTS (SELECT 1 FROM update_files WHERE object_id = ?) OR EXISTS (SELECT 1 FROM feedback_files WHERE object_id = ?)`, id, id).Scan(&used)
	return used, err
}

// Delete deletes an object, which nothing can have any more.
func (r *ObjectRepository) Delete(ctx context.Context, id string) error {
	_, err := on(ctx, r.db).ExecContext(ctx, `DELETE FROM objects WHERE id = ?`, id)
	return err
}

// scanObject reads objectColumns, after any columns before them.
func scanObject(row interface{ Scan(dest ...any) error }, before ...any) (repositories.Object, error) {
	var (
		o       repositories.Object
		created string
	)
	err := row.Scan(append(before, &o.ID, &o.Project.Product, &o.Project.Project, &o.Provider, &o.ExternalReferenceID, &o.Name, &o.ContentType, &o.Size, &created)...)
	if err != nil {
		return o, err
	}
	o.CreatedAt, err = time.Parse(time.RFC3339Nano, created)
	return o, err
}
