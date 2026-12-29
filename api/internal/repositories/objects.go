package repositories

import (
	"context"
	"time"

	"github.com/docqet/docqet/api/internal/state"
)

// Object is the record of an uploaded file. Its bytes are in an object store,
// and whatever has the file, such as an update, points here by its ID.
type Object struct {
	ID      string
	Project state.ProjectKey
	// Provider is the object store holding its bytes, and
	// ExternalReferenceID the key they're under there. Neither is shown.
	Provider            string
	ExternalReferenceID string
	Name                string
	ContentType         string
	Size                int64
	CreatedAt           time.Time
}

// ObjectRepository keeps the record of each product's objects.
type ObjectRepository interface {
	// Create stores o.
	Create(ctx context.Context, o Object) error
	// Get returns one of a product's objects, or ErrNotFound.
	Get(ctx context.Context, product, id string) (Object, error)
	// InUse returns whether feedback or an update has an object.
	InUse(ctx context.Context, id string) (bool, error)
	// Delete deletes an object, which nothing can have any more.
	Delete(ctx context.Context, id string) error
}
