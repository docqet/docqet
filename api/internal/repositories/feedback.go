package repositories

import (
	"context"
	"time"

	"github.com/docqet/docqet/api/internal/state"
)

// Feedback is a piece of feedback: what a user of a project's app, or someone
// on the team, said, what was sent along with it, and what the team has made
// of it since.
type Feedback struct {
	ID      string
	Project state.ProjectKey
	// Type is issue, idea, question or praise, or empty when nobody has
	// said.
	Type    string
	Words   string
	Summary string
	// Page is what the app calls where the user was, and Address the path
	// there.
	Page    string
	Address string
	// User is whatever the app's team chose to tell its users apart by, or
	// empty when they chose nothing.
	User string
	// FromTeam is whether it's the team's own, rather than something a user
	// said.
	FromTeam bool
	Metadata []Metadata
	// Docs are references to the docs it's about.
	Docs []string
	// Group is the group it's in, or nil.
	Group *FeedbackGroup
	// Update is the ID of the update the user was reading when they gave it, or
	// empty.
	Update  string
	Closed  bool
	Files   []FeedbackFile
	GivenAt time.Time
}

// Metadata is one thing an app's team chose to send with feedback, or how the
// team added it.
type Metadata struct {
	Name  string `json:"name"`
	Value string `json:"value"`
}

// FeedbackFile is a picture or document added to feedback. Body is only there
// when the file itself is asked for.
type FeedbackFile struct {
	ID          string
	Name        string
	ContentType string
	Size        int64
	Body        []byte
}

// FeedbackGroup is what feedback about the same thing is put together in.
type FeedbackGroup struct {
	ID   string
	Name string
}

// FeedbackRepository keeps each product's feedback.
type FeedbackRepository interface {
	// Create stores f, with its files.
	Create(ctx context.Context, f Feedback) error
	// List returns a product's feedback, newest first, without its files'
	// bodies.
	List(ctx context.Context, product string) ([]Feedback, error)
	// Get returns a piece of a product's feedback, without its files'
	// bodies, or ErrNotFound.
	Get(ctx context.Context, product, id string) (Feedback, error)
	// Update stores what the team can change of f: its type, summary, docs,
	// group and whether it's closed.
	Update(ctx context.Context, f Feedback) error
	// GetFile returns a file on a piece of a product's feedback, with its
	// body, or ErrNotFound.
	GetFile(ctx context.Context, product, feedback, id string) (FeedbackFile, error)
	// CreateGroup stores a product's group, with nothing in it.
	CreateGroup(ctx context.Context, product string, g FeedbackGroup) error
	// GetGroup returns a product's group, or ErrNotFound.
	GetGroup(ctx context.Context, product, id string) (FeedbackGroup, error)
	// UpdateGroup stores a group's name.
	UpdateGroup(ctx context.Context, g FeedbackGroup) error
	// CountInGroup returns how many pieces are in a group.
	CountInGroup(ctx context.Context, id string) (int, error)
	// DeleteGroup deletes a group, leaving what was in it in none.
	DeleteGroup(ctx context.Context, id string) error
}
