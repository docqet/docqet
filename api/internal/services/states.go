// Package services is where the server's work is orchestrated: what to check,
// what to store, and in what order, over the repositories.
package services

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"regexp"
	"sync"
	"time"

	"github.com/docqet/docqet/api/internal/cache"
	"github.com/docqet/docqet/api/internal/check"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/state"
)

var (
	// ErrInvalidState is returned for a state that isn't one, or that's sent
	// for another project or commit than it says.
	ErrInvalidState = errors.New("services: invalid state")
	// ErrProjectNotFound is returned for a project with nothing applied.
	ErrProjectNotFound = errors.New("services: project not found")
	// ErrCommitNotFound is returned for a commit that hasn't been applied.
	ErrCommitNotFound = errors.New("services: commit not found")
)

// StateService takes the states `docqet apply` sends, and hands them back.
type StateService struct {
	states repositories.StateRepository
	uow    repositories.UnitOfWork
	cache  cache.Provider
	now    func() time.Time
	// loading is held by the read loading states the cache doesn't have.
	loading sync.Mutex
}

// NewStateService returns a StateService over states, writing in uow's
// transactions, and keeping the states it reads in cache.
func NewStateService(states repositories.StateRepository, uow repositories.UnitOfWork, cache cache.Provider) *StateService {
	return &StateService{states: states, uow: uow, cache: cache, now: time.Now}
}

// Applied is a project's state at a commit, as the server holds it.
type Applied struct {
	Commit repositories.AppliedCommit
	State  *state.State
}

var (
	shaPattern = regexp.MustCompile(`^(?:[0-9a-f]{40}|[0-9a-f]{64})$`)
	// versionPattern is a docqet's version, or empty when it isn't said.
	versionPattern = regexp.MustCompile(`^[0-9A-Za-z._+/-]{0,100}$`)
)

// Apply stores a project's state at a commit, replacing any stored for it,
// so sending a commit twice changes nothing. It checks the state as the CLI
// does, and keeps the findings it finds itself rather than the ones it's
// sent, but for those only files show. It returns ErrInvalidState for a state
// that isn't one, or that's for another project. created reports whether the
// commit is new to the server.
// docqet:implements capability:apply-states component:server rule:applying-twice-changes-nothing
func (s *StateService) Apply(ctx context.Context, project state.ProjectKey, sha string, a state.Applied) (result Applied, created bool, err error) {
	invalid := func(format string, args ...any) error {
		return fmt.Errorf("%w: %s", ErrInvalidState, fmt.Sprintf(format, args...))
	}
	if !shaPattern.MatchString(sha) {
		return Applied{}, false, invalid("%q isn't a full commit SHA", sha)
	}
	committedAt, err := time.Parse(time.RFC3339, a.CommittedAt)
	if err != nil {
		return Applied{}, false, invalid("committedAt %q isn't an RFC 3339 time", a.CommittedAt)
	}
	for _, p := range a.Parents {
		if !shaPattern.MatchString(p) {
			return Applied{}, false, invalid("parent %q isn't a full commit SHA", p)
		}
	}
	if !versionPattern.MatchString(a.IndexedBy) {
		return Applied{}, false, invalid("indexedBy isn't a version")
	}
	st := a.State
	if err := check.Validate(&st); err != nil {
		return Applied{}, false, invalid("%s", err)
	}
	if st.Key() != project {
		return Applied{}, false, invalid("the state is project %s's, not %s's", st.Key(), project)
	}

	st.Commit = sha
	check.Recheck(&st)
	hash, body, err := packState(&st)
	if err != nil {
		return Applied{}, false, err
	}
	c := repositories.AppliedCommit{
		Key:         project,
		SHA:         sha,
		Parents:     a.Parents,
		CommittedAt: committedAt,
		AppliedAt:   s.now(),
		StateHash:   hash,
		IndexedAt:   st.IndexedAt,
		IndexedBy:   a.IndexedBy,
	}
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		if err := s.states.PutState(ctx, hash, body); err != nil {
			return err
		}
		if created, err = s.states.UpsertCommit(ctx, c); err != nil || created {
			return err
		}
		// Sent again, it was applied when it first was.
		c, err = s.states.GetCommit(ctx, project, sha)
		return err
	})
	if err != nil {
		return Applied{}, false, err
	}
	return Applied{Commit: c, State: &st}, created, nil
}

// Remove deletes a project: every commit applied for it, and the states no
// other project's commits share. It returns ErrProjectNotFound when nothing's
// been applied for it. Applying the project again brings it back.
// docqet:implements capability:remove-a-project
func (s *StateService) Remove(ctx context.Context, project state.ProjectKey) error {
	return s.uow.Do(ctx, func(ctx context.Context) error {
		err := s.states.DeleteCommits(ctx, project)
		if errors.Is(err, repositories.ErrNotFound) {
			return ErrProjectNotFound
		}
		if err != nil {
			return err
		}
		return s.states.DeleteUnusedStates(ctx)
	})
}

// packState is the state as it's stored, gzipped and without what's particular
// to the commit it was indexed at, so commits that change nothing in the docs
// share one, and the hash it's stored under, which is its JSON's.
func packState(st *state.State) (hash string, body []byte, err error) {
	stored := *st
	stored.Commit, stored.Branch, stored.IndexedAt = "", "", ""
	plain, err := json.Marshal(stored)
	if err != nil {
		return "", nil, err
	}
	sum := sha256.Sum256(plain)
	var packed bytes.Buffer
	w := gzip.NewWriter(&packed)
	if _, err := w.Write(plain); err != nil {
		return "", nil, err
	}
	if err := w.Close(); err != nil {
		return "", nil, err
	}
	return hex.EncodeToString(sum[:]), packed.Bytes(), nil
}

// unpackState reads a state as packState stored it, or as it was stored before
// states were gzipped: JSON, which never starts as gzip does.
func unpackState(body []byte) (*state.State, error) {
	var from io.Reader = bytes.NewReader(body)
	if bytes.HasPrefix(body, []byte{0x1f, 0x8b}) {
		r, err := gzip.NewReader(from)
		if err != nil {
			return nil, err
		}
		from = r
	}
	st := &state.State{}
	if err := json.NewDecoder(from).Decode(st); err != nil {
		return nil, err
	}
	return st, nil
}

// GetCommit returns a project's applied commit, without its state, or
// ErrCommitNotFound.
func (s *StateService) GetCommit(ctx context.Context, project state.ProjectKey, sha string) (repositories.AppliedCommit, error) {
	c, err := s.states.GetCommit(ctx, project, sha)
	if errors.Is(err, repositories.ErrNotFound) {
		return c, ErrCommitNotFound
	}
	return c, err
}

// GetLatest returns a project's latest applied state, by commit time, or
// ErrProjectNotFound when nothing's been applied for it.
func (s *StateService) GetLatest(ctx context.Context, project state.ProjectKey) (Applied, error) {
	c, err := s.states.GetLatestCommit(ctx, project)
	if errors.Is(err, repositories.ErrNotFound) {
		return Applied{}, ErrProjectNotFound
	}
	if err != nil {
		return Applied{}, err
	}
	stored, err := s.storedStates(ctx, []repositories.AppliedCommit{c})
	if err != nil {
		return Applied{}, err
	}
	return appliedAt(c, stored[c.StateHash]), nil
}

// ListLatest returns every project's latest applied state, by product, then
// by project ID.
func (s *StateService) ListLatest(ctx context.Context) ([]Applied, error) {
	commits, err := s.states.ListLatestCommits(ctx)
	if err != nil {
		return nil, err
	}
	stored, err := s.storedStates(ctx, commits)
	if err != nil {
		return nil, err
	}
	latest := make([]Applied, len(commits))
	for i, c := range commits {
		latest[i] = appliedAt(c, stored[c.StateHash])
	}
	return latest, nil
}

// Revision says what's applied: it's the same twice only when every project's
// latest state is, so an answer worked out from them at one still holds at the
// other. It reads no state.
func (s *StateService) Revision(ctx context.Context) (string, error) {
	commits, err := s.states.ListLatestCommits(ctx)
	if err != nil {
		return "", err
	}
	hash := sha256.New()
	if err := json.NewEncoder(hash).Encode(commits); err != nil {
		return "", err
	}
	return hex.EncodeToString(hash.Sum(nil)), nil
}

// storedStates returns the states commits point at, by hash: from the cache,
// and in one query for all that aren't there.
func (s *StateService) storedStates(ctx context.Context, commits []repositories.AppliedCommit) (map[string]*state.State, error) {
	found := make(map[string]*state.State, len(commits))
	missing := func() []string {
		var hashes []string
		for _, c := range commits {
			if found[c.StateHash] != nil {
				continue
			}
			if st, ok := s.cache.Get(ctx, c.StateHash); ok {
				found[c.StateHash] = st
			} else {
				hashes = append(hashes, c.StateHash)
			}
		}
		return hashes
	}
	if len(missing()) == 0 {
		return found, nil
	}
	// A page makes many reads at once. After a restart each would load every
	// state, so one does, and the rest find them in the cache.
	s.loading.Lock()
	defer s.loading.Unlock()
	hashes := missing()
	if len(hashes) == 0 {
		return found, nil
	}
	bodies, err := s.states.ListStates(ctx, hashes)
	if err != nil {
		return nil, err
	}
	for _, c := range commits {
		if found[c.StateHash] != nil {
			continue
		}
		body, ok := bodies[c.StateHash]
		if !ok {
			return nil, fmt.Errorf("the state of %s at %s: %w", c.Key, c.SHA, repositories.ErrNotFound)
		}
		st, err := unpackState(body)
		if err != nil {
			return nil, fmt.Errorf("the state of %s at %s: %w", c.Key, c.SHA, err)
		}
		s.cache.Put(ctx, c.StateHash, st)
		found[c.StateHash] = st
	}
	return found, nil
}

// appliedAt is c with its state. Everything in the state but its header is
// shared with other reads, so it's never changed.
func appliedAt(c repositories.AppliedCommit, stored *state.State) Applied {
	// Commits can share a state, so what's this commit's goes on a copy.
	st := *stored
	st.Commit, st.IndexedAt = c.SHA, c.IndexedAt
	st.CommittedAt = c.CommittedAt.UTC().Format(time.RFC3339)
	return Applied{Commit: c, State: &st}
}
