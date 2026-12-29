package repositories

import (
	"context"
	"time"

	"github.com/docqet/docqet/api/internal/state"
)

// Update is what one change means for the people using a project's app, as the
// team wrote it for them, with what only the team sees.
type Update struct {
	ID      string
	Project state.ProjectKey
	// Kind is new, improved or fixed.
	Kind  string
	Title string
	// Body is a few sentences of Markdown, or empty.
	Body  string
	Files []UpdateFile
	// Docs are references to the docs it's about.
	Docs []string
	// Answers are the IDs of the feedback it answers, each a piece or a group.
	Answers []string
	// AskedFor is whether users are told that people asked for it.
	AskedFor bool
	Commits  []string
	// PublishWhenLive is whether a draft is published once all its commits
	// are live, as a deploy's pipeline says.
	PublishWhenLive bool
	// Release is the ID of the release it's in, or empty.
	Release                string
	DraftedBy, PublishedBy string
	CreatedAt              time.Time
	// PublishedAt is nil while it's a draft.
	PublishedAt *time.Time
}

// UpdateFile is an image or video on an update.
type UpdateFile struct {
	Object
	// Description says what it shows, for people who can't see it.
	Description string
}

// Release is a named set of updates that go out together.
type Release struct {
	ID        string
	Project   state.ProjectKey
	Name      string
	Intro     string
	CreatedAt time.Time
	// PublishedAt is nil while it's a draft.
	PublishedAt *time.Time
}

// UpdateRepository keeps each product's updates and releases.
type UpdateRepository interface {
	// Create stores u, with no files.
	Create(ctx context.Context, u Update) error
	// List returns a product's updates, newest first by when they were
	// published, or else drafted.
	List(ctx context.Context, product string) ([]Update, error)
	// Get returns one of a product's updates, or ErrNotFound.
	Get(ctx context.Context, product, id string) (Update, error)
	// Update stores everything about u but its files and who drafted it when.
	Update(ctx context.Context, u Update) error
	// Delete deletes an update, letting go of its files, whose objects stay.
	Delete(ctx context.Context, id string) error
	// GetByFile returns the one of a product's updates that has an object, or
	// ErrNotFound.
	GetByFile(ctx context.Context, product, object string) (Update, error)
	// AddFile puts an object on an update.
	AddFile(ctx context.Context, update, object, description string) error
	// RemoveFile takes an object off an update. The object stays.
	RemoveFile(ctx context.Context, update, object string) error

	// CreateRelease stores r.
	CreateRelease(ctx context.Context, r Release) error
	// ListReleases returns a product's releases, in the order updates are.
	ListReleases(ctx context.Context, product string) ([]Release, error)
	// GetRelease returns one of a product's releases, or ErrNotFound.
	GetRelease(ctx context.Context, product, id string) (Release, error)
	// UpdateRelease stores r's name, introduction and when it was published.
	UpdateRelease(ctx context.Context, r Release) error
	// DeleteRelease deletes a release, leaving its updates in none.
	DeleteRelease(ctx context.Context, id string) error
}
