package services

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/state"
)

var (
	// ErrInvalidFeedback is returned for feedback, or a change to it, that
	// can't be kept.
	ErrInvalidFeedback = errors.New("services: invalid feedback")
	// ErrFeedbackNotFound is returned for feedback, or a file on it, that a
	// product doesn't have.
	ErrFeedbackNotFound = errors.New("services: feedback not found")
	// ErrFeedbackGroupNotFound is returned for a group a product doesn't have.
	ErrFeedbackGroupNotFound = errors.New("services: feedback group not found")
)

// How much one piece of feedback can hold.
const (
	MaxFeedbackFiles     = 5
	MaxFeedbackFileBytes = 10 << 20
	maxWords             = 10_000
	maxShort             = 500
	maxSummary           = 120
	maxListed            = 20
)

// feedbackTypes are the types a piece can have. One without has none of them.
var feedbackTypes = []string{"issue", "idea", "question", "praise"}

// docRefPattern is a reference to a doc, as the server keys it: one scoped to
// its project in a product has that project before its ID.
var docRefPattern = regexp.MustCompile(`^(?:area|feature|capability|concept|entry|persona|problem|initiative|rule|mechanism|component|gap|tradeoff|decision):[a-z0-9-]+(?:/[a-z0-9-]+)?$`)

// safeImages are the pictures a browser can show as they are. Anything else a
// user adds is only ever downloaded.
var safeImages = []string{"image/png", "image/jpeg", "image/gif", "image/webp"}

// FeedbackService takes what an app's users say, and what the team adds, and
// lets the team sort it:
// type it, summarize it, tie it to docs, group it and close it. None of it
// touches a doc or a figure worked out from one.
// docqet:implements rule:feedback-changes-no-intention
type FeedbackService struct {
	feedback repositories.FeedbackRepository
	states   repositories.StateRepository
	uow      repositories.UnitOfWork
	now      func() time.Time
}

// NewFeedbackService returns a FeedbackService over feedback, for the projects
// in states, writing in uow's transactions.
func NewFeedbackService(feedback repositories.FeedbackRepository, states repositories.StateRepository, uow repositories.UnitOfWork) *FeedbackService {
	return &FeedbackService{feedback: feedback, states: states, uow: uow, now: time.Now}
}

// Give keeps a piece of feedback from a user of project's app, open and in no
// group. Its ID, when it was given, and each file's ID, type and size are the
// server's to say. It returns ErrInvalidFeedback for one that can't be kept,
// and ErrProjectNotFound for a project with nothing applied.
// docqet:implements capability:give-feedback
// docqet:gap gap:feedback-keeps-what-an-app-sends
func (s *FeedbackService) Give(ctx context.Context, project state.ProjectKey, f repositories.Feedback) error {
	f.FromTeam = false
	_, err := s.keep(ctx, project, f)
	return err
}

// Add keeps a piece of feedback someone on the team adds to project: their
// own, or what a user told them, and returns it. It's kept as Give keeps one,
// and its errors are the same. The team's own names no user, since only users
// are counted.
// docqet:implements capability:add-feedback rule:a-user-counts-once
func (s *FeedbackService) Add(ctx context.Context, project state.ProjectKey, f repositories.Feedback) (repositories.Feedback, error) {
	if f.FromTeam && f.User != "" {
		return f, invalidFeedback("it's either a user's or the team's own, not both")
	}
	return s.keep(ctx, project, f)
}

// keep checks f and stores it, open and in no group, as Give says.
func (s *FeedbackService) keep(ctx context.Context, project state.ProjectKey, f repositories.Feedback) (repositories.Feedback, error) {
	f.Project = project
	f.Words, f.Summary = cleanText(f.Words), cleanText(f.Summary)
	f.Page, f.Address, f.User, f.Update = withoutNUL(f.Page), withoutNUL(f.Address), withoutNUL(f.User), withoutNUL(f.Update)
	for i, m := range f.Metadata {
		f.Metadata[i] = repositories.Metadata{Name: withoutNUL(m.Name), Value: withoutNUL(m.Value)}
	}
	for i := range f.Files {
		f.Files[i].Name = withoutNUL(f.Files[i].Name)
	}
	if f.Words == "" && len(f.Files) == 0 {
		return f, invalidFeedback("it says nothing and has nothing added")
	}
	if len(f.Files) > MaxFeedbackFiles {
		return f, invalidFeedback("it has more than %d files", MaxFeedbackFiles)
	}
	if len(f.Metadata) > maxListed {
		return f, invalidFeedback("it has more than %d pieces of metadata", maxListed)
	}
	if utf8.RuneCountInString(f.Words) > maxWords {
		return f, invalidFeedback("it's longer than %d characters", maxWords)
	}
	short := []string{f.Page, f.Address, f.User, f.Update}
	for _, m := range f.Metadata {
		short = append(short, m.Name, m.Value)
	}
	for _, file := range f.Files {
		short = append(short, file.Name)
	}
	for _, text := range short {
		if utf8.RuneCountInString(text) > maxShort {
			return f, invalidFeedback("something sent with it is longer than %d characters", maxShort)
		}
	}
	if err := validateSorting(f); err != nil {
		return f, err
	}
	if _, err := s.states.GetLatestCommit(ctx, project); errors.Is(err, repositories.ErrNotFound) {
		return f, ErrProjectNotFound
	} else if err != nil {
		return f, err
	}

	f.ID, f.GivenAt, f.Closed, f.Group, f.Docs = newID(), s.now(), false, nil, distinct(f.Docs)
	for i := range f.Files {
		file := &f.Files[i]
		if len(file.Body) > MaxFeedbackFileBytes {
			return f, invalidFeedback("%s is over %d MB", file.Name, MaxFeedbackFileBytes>>20)
		}
		file.ID, file.Size = newID(), int64(len(file.Body))
		// What it is comes from what's in it, never from what it says it is.
		file.ContentType = http.DetectContentType(file.Body)
		if !slices.Contains(safeImages, file.ContentType) {
			file.ContentType = "application/octet-stream"
		}
	}
	return f, s.uow.Do(ctx, func(ctx context.Context) error { return s.feedback.Create(ctx, f) })
}

// List returns a product's feedback, newest first.
func (s *FeedbackService) List(ctx context.Context, product string) ([]repositories.Feedback, error) {
	return s.feedback.List(ctx, product)
}

// GetFile returns a file on a piece of feedback, or ErrFeedbackNotFound.
func (s *FeedbackService) GetFile(ctx context.Context, product, feedback, id string) (repositories.FeedbackFile, error) {
	file, err := s.feedback.GetFile(ctx, product, feedback, id)
	if errors.Is(err, repositories.ErrNotFound) {
		return file, ErrFeedbackNotFound
	}
	return file, err
}

// FeedbackChange is what the team changes of a piece. Anything nil stays as
// it is. An empty Type or Group is none.
type FeedbackChange struct {
	Type    *string
	Summary *string
	Docs    *[]string
	Closed  *bool
	Group   *string
}

// Update changes a piece of feedback. Taking one out of a group that leaves
// fewer than two in it ends the group. It returns ErrInvalidFeedback,
// ErrFeedbackNotFound or ErrFeedbackGroupNotFound.
// docqet:implements capability:categorize-feedback capability:relate-feedback-to-docs capability:close-feedback
func (s *FeedbackService) Update(ctx context.Context, product, id string, change FeedbackChange) (f repositories.Feedback, err error) {
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		if f, err = s.get(ctx, product, id); err != nil {
			return err
		}
		if change.Type != nil {
			f.Type = *change.Type
		}
		if change.Summary != nil {
			f.Summary = cleanText(*change.Summary)
		}
		if change.Docs != nil {
			f.Docs = distinct(*change.Docs)
		}
		if change.Closed != nil {
			f.Closed = *change.Closed
		}
		if err := validateSorting(f); err != nil {
			return err
		}
		if change.Group == nil {
			return s.feedback.Update(ctx, f)
		}
		var group *repositories.FeedbackGroup
		if *change.Group != "" {
			g, err := s.getGroup(ctx, product, *change.Group)
			if err != nil {
				return err
			}
			group = &g
		}
		return s.move(ctx, &f, group)
	})
	return f, err
}

// Group puts two or more pieces of feedback together in a new group, taking
// each out of any it was in. It returns ErrInvalidFeedback for fewer than
// two, or no name, and ErrFeedbackNotFound.
// docqet:implements capability:group-matching-feedback
func (s *FeedbackService) Group(ctx context.Context, product, name string, ids []string) (repositories.FeedbackGroup, error) {
	g := repositories.FeedbackGroup{ID: newID(), Name: cleanText(name)}
	if err := validateGroupName(g.Name); err != nil {
		return g, err
	}
	if len(slices.Compact(slices.Sorted(slices.Values(ids)))) < 2 {
		return g, invalidFeedback("a group takes two pieces of feedback or more")
	}
	return g, s.uow.Do(ctx, func(ctx context.Context) error {
		if err := s.feedback.CreateGroup(ctx, product, g); err != nil {
			return err
		}
		for _, id := range ids {
			f, err := s.get(ctx, product, id)
			if err != nil {
				return err
			}
			if err := s.move(ctx, &f, &g); err != nil {
				return err
			}
		}
		return nil
	})
}

// RenameGroup renames a group. Two can have the same name. It returns
// ErrInvalidFeedback for no name, and ErrFeedbackGroupNotFound.
// docqet:implements capability:group-matching-feedback
func (s *FeedbackService) RenameGroup(ctx context.Context, product, id, name string) (repositories.FeedbackGroup, error) {
	name = cleanText(name)
	if err := validateGroupName(name); err != nil {
		return repositories.FeedbackGroup{}, err
	}
	g, err := s.getGroup(ctx, product, id)
	if err != nil {
		return g, err
	}
	g.Name = name
	return g, s.feedback.UpdateGroup(ctx, g)
}

// move puts f in group, or in none, ending the one it leaves when fewer than
// two are left in it.
func (s *FeedbackService) move(ctx context.Context, f *repositories.Feedback, group *repositories.FeedbackGroup) error {
	left := f.Group
	f.Group = group
	if err := s.feedback.Update(ctx, *f); err != nil {
		return err
	}
	if left == nil || (group != nil && group.ID == left.ID) {
		return nil
	}
	n, err := s.feedback.CountInGroup(ctx, left.ID)
	if err != nil || n >= 2 {
		return err
	}
	return s.feedback.DeleteGroup(ctx, left.ID)
}

func (s *FeedbackService) get(ctx context.Context, product, id string) (repositories.Feedback, error) {
	f, err := s.feedback.Get(ctx, product, id)
	if errors.Is(err, repositories.ErrNotFound) {
		return f, ErrFeedbackNotFound
	}
	return f, err
}

func (s *FeedbackService) getGroup(ctx context.Context, product, id string) (repositories.FeedbackGroup, error) {
	g, err := s.feedback.GetGroup(ctx, product, id)
	if errors.Is(err, repositories.ErrNotFound) {
		return g, ErrFeedbackGroupNotFound
	}
	return g, err
}

// validateSorting checks what both an app and the team can say of a piece:
// its type, its summary and the docs it's about.
func validateSorting(f repositories.Feedback) error {
	if f.Type != "" && !slices.Contains(feedbackTypes, f.Type) {
		return invalidFeedback("its type is none of %s", strings.Join(feedbackTypes, ", "))
	}
	if utf8.RuneCountInString(f.Summary) > maxSummary {
		return invalidFeedback("its summary is longer than %d characters", maxSummary)
	}
	if len(f.Docs) > maxListed {
		return invalidFeedback("it's about more than %d docs", maxListed)
	}
	for _, ref := range f.Docs {
		if !docRefPattern.MatchString(ref) {
			return invalidFeedback("%q isn't a reference to a doc, such as capability:check-out", ref)
		}
	}
	return nil
}

// cleanText is s with no space around it, or NUL characters in it.
func cleanText(s string) string {
	return strings.TrimSpace(withoutNUL(s))
}

// withoutNUL is s without NUL characters, which nobody types and not every
// database keeps in text.
func withoutNUL(s string) string {
	return strings.ReplaceAll(s, "\x00", "")
}

// distinct returns refs in order, each once.
func distinct(refs []string) []string {
	var once []string
	for _, ref := range refs {
		if !slices.Contains(once, ref) {
			once = append(once, ref)
		}
	}
	return once
}

func validateGroupName(name string) error {
	if name == "" {
		return invalidFeedback("a group needs a name")
	}
	if utf8.RuneCountInString(name) > maxSummary {
		return invalidFeedback("the group's name is longer than %d characters", maxSummary)
	}
	return nil
}

func invalidFeedback(format string, args ...any) error {
	return fmt.Errorf("%w: %s", ErrInvalidFeedback, fmt.Sprintf(format, args...))
}

// newID returns an ID that sorts by when it was made.
func newID() string {
	return uuid.Must(uuid.NewV7()).String()
}
