package repositories

import (
	"context"
	"time"

	"github.com/docqet/docqet/api/internal/state"
)

// AppliedCommit is a project's state at a commit on its main branch, as
// stored: the commit, where it is in history, and the hash of its state.
type AppliedCommit struct {
	Key         state.ProjectKey
	SHA         string
	Parents     []string
	CommittedAt time.Time
	AppliedAt   time.Time
	StateHash   string
	IndexedAt   string
	IndexedBy   string // the version of the docqet that indexed it, or empty
}

// StateRepository keeps each project's applied states: every distinct state
// once, by its hash, and every commit pointing at its state. Two products can
// each have a project with the same ID, and they're two projects.
type StateRepository interface {
	// PutState stores a state's body under its hash, unless one is stored
	// there already.
	PutState(ctx context.Context, hash string, body []byte) error
	// ListStates returns the state bodies stored under hashes, by hash, in one
	// query. One with nothing stored under it is left out.
	ListStates(ctx context.Context, hashes []string) (map[string][]byte, error)
	// UpsertCommit stores c, replacing what's stored for its project and SHA,
	// but for when it was first applied.
	// created reports whether there was nothing stored for them before.
	UpsertCommit(ctx context.Context, c AppliedCommit) (created bool, err error)
	// GetCommit returns a project's commit, or ErrNotFound.
	GetCommit(ctx context.Context, project state.ProjectKey, sha string) (AppliedCommit, error)
	// GetLatestCommit returns a project's most recent commit by commit time,
	// or ErrNotFound when none is stored.
	GetLatestCommit(ctx context.Context, project state.ProjectKey) (AppliedCommit, error)
	// ListLatestCommits returns the commit GetLatestCommit does for every
	// project with one stored, by product, then by the project's ID.
	ListLatestCommits(ctx context.Context) ([]AppliedCommit, error)
	// DeleteCommits deletes every commit stored for a project, or returns
	// ErrNotFound when none is. The states they point at stay.
	DeleteCommits(ctx context.Context, project state.ProjectKey) error
	// DeleteUnusedStates deletes every state no commit points at.
	DeleteUnusedStates(ctx context.Context) error
}
