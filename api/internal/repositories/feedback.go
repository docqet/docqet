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
	// Email is the address of the user who gave it, or empty, and CanBeEmailed
	// whether they said the team can write to it. When they didn't, their app
	// sent it without asking.
	Email        string
	CanBeEmailed bool
	// Error is what broke, or nil.
	Error    *ErrorDetails
	Metadata []Metadata
	// Docs are references to the docs it's about.
	Docs []string
	// Group is the group it's in, or nil.
	Group *FeedbackGroup
	// Update is the ID of the update the user was reading when they gave it, or
	// empty.
	Update string
	Closed bool
	// Files are the pictures and documents added to it.
	Files   []Object
	GivenAt time.Time
}

// Metadata is one thing an app's team chose to send with feedback, or how the
// team added it.
type Metadata struct {
	Name  string `json:"name"`
	Value string `json:"value"`
}

// ErrorDetails are what an app sends about something that broke, for whoever
// fixes it. An issue where nothing broke has only the browser and the messages.
type ErrorDetails struct {
	Message string `json:"message"`
	// Stack is where in the code it broke, as the browser has it.
	Stack   string `json:"stack"`
	Browser string `json:"browser"`
	// Messages are the app's last warnings and errors before it, oldest first.
	Messages []AppMessage `json:"messages"`
}

// AppMessage is something an app logged. Level is warn or error.
type AppMessage struct {
	Level string `json:"level"`
	Text  string `json:"text"`
}

// FeedbackGroup is what feedback about the same thing is put together in.
type FeedbackGroup struct {
	ID   string
	Name string
}

// FeedbackRepository keeps each product's feedback.
type FeedbackRepository interface {
	// Create stores f, with its files, whose objects are already stored.
	Create(ctx context.Context, f Feedback) error
	// List returns a product's feedback, newest first.
	List(ctx context.Context, product string) ([]Feedback, error)
	// Get returns a piece of a product's feedback, or ErrNotFound.
	Get(ctx context.Context, product, id string) (Feedback, error)
	// Update stores what the team can change of f: its type, summary, docs,
	// group and whether it's closed.
	Update(ctx context.Context, f Feedback) error
	// Delete deletes a piece of feedback, letting go of its files, whose
	// objects stay.
	Delete(ctx context.Context, id string) error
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
