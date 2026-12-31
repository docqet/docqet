package services

import (
	"context"
	"errors"
	"fmt"
	"net/mail"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/state"
	"github.com/docqet/docqet/api/internal/webhooks"
)

var (
	// ErrInvalidFeedback is returned for feedback, or a change to it, that
	// can't be kept.
	ErrInvalidFeedback = errors.New("services: invalid feedback")
	// ErrFeedbackNotFound is returned for feedback a product doesn't have.
	ErrFeedbackNotFound = errors.New("services: feedback not found")
	// ErrFeedbackGroupNotFound is returned for a group a product doesn't have.
	ErrFeedbackGroupNotFound = errors.New("services: feedback group not found")
)

// How much one piece of feedback can hold.
const (
	MaxFeedbackFiles = 5
	maxWords         = 10_000
	maxShort         = 500
	maxSummary       = 120
	maxListed        = 20
	maxEmail         = 254
	maxErrorMessage  = 1_000
	maxStack         = 10_000
	maxAppMessages   = 20
	maxAppMessage    = 1_000
)

// appMessageLevels are what an app's message can be.
var appMessageLevels = []string{"warn", "error"}

// feedbackTypes are the types a piece can have. One without has none of them.
var feedbackTypes = []string{"issue", "idea", "question", "praise"}

// docRefPattern is a reference to a doc, as the server keys it: one scoped to
// its project in a product has that project before its ID.
var docRefPattern = regexp.MustCompile(`^(?:area|feature|capability|concept|entry|persona|problem|initiative|rule|mechanism|component|gap|tradeoff|decision):[a-z0-9-]+(?:/[a-z0-9-]+)?$`)

// FeedbackService takes what an app's users say, and what the team adds, and
// lets the team sort it:
// type it, summarize it, tie it to docs, group it and close it. None of it
// touches a doc or a figure worked out from one.
// docqet:implements rule:feedback-changes-no-intention
type FeedbackService struct {
	feedback repositories.FeedbackRepository
	objects  *ObjectService
	states   repositories.StateRepository
	uow      repositories.UnitOfWork
	webhooks *webhooks.Sender
	now      func() time.Time
}

// NewFeedbackService returns a FeedbackService over feedback, whose files are
// in objects, for the projects in states, writing in uow's transactions, and
// telling hooks, which can be nil, about each new piece.
func NewFeedbackService(feedback repositories.FeedbackRepository, objects *ObjectService, states repositories.StateRepository, uow repositories.UnitOfWork, hooks *webhooks.Sender) *FeedbackService {
	return &FeedbackService{feedback: feedback, objects: objects, states: states, uow: uow, webhooks: hooks, now: time.Now}
}

// Give keeps a piece of feedback from a user of project's app, open and in no
// group, with the files they added. Its ID, when it was given, and what each
// file is are the server's to say. It returns ErrInvalidFeedback for one that
// can't be kept, and ErrProjectNotFound for a project with nothing applied.
// docqet:implements capability:give-feedback
// docqet:gap gap:feedback-keeps-what-an-app-sends
func (s *FeedbackService) Give(ctx context.Context, project state.ProjectKey, f repositories.Feedback, files []Upload) error {
	f.FromTeam = false
	_, err := s.keep(ctx, project, f, files)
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
	return s.keep(ctx, project, f, nil)
}

// keep checks f and stores it, open and in no group, as Give says. Once it's
// stored, other tools are told.
func (s *FeedbackService) keep(ctx context.Context, project state.ProjectKey, f repositories.Feedback, files []Upload) (repositories.Feedback, error) {
	f.Project = project
	f.Words, f.Summary = cleanText(f.Words), cleanText(f.Summary)
	f.Page, f.Address, f.User, f.Update = withoutNUL(f.Page), withoutNUL(f.Address), withoutNUL(f.User), withoutNUL(f.Update)
	for i, m := range f.Metadata {
		f.Metadata[i] = repositories.Metadata{Name: withoutNUL(m.Name), Value: withoutNUL(m.Value)}
	}
	if f.Words == "" && len(files) == 0 && f.Error == nil {
		return f, invalidFeedback("it says nothing and has nothing added")
	}
	if err := validateEmail(&f); err != nil {
		return f, err
	}
	if err := validateError(f.Error); err != nil {
		return f, err
	}
	if len(files) > MaxFeedbackFiles {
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

	f.ID, f.GivenAt, f.Closed, f.Group, f.Docs, f.Files = newID(), s.now(), false, nil, distinct(f.Docs), nil
	for _, file := range files {
		o, err := s.objects.put(ctx, project, file)
		if err != nil {
			s.objects.discard(ctx, f.Files)
			if errors.Is(err, ErrInvalidObject) {
				return f, invalidFeedback("%s", strings.TrimPrefix(err.Error(), ErrInvalidObject.Error()+": "))
			}
			return f, err
		}
		f.Files = append(f.Files, o)
	}
	err := s.uow.Do(ctx, func(ctx context.Context) error {
		for _, o := range f.Files {
			if err := s.objects.objects.Create(ctx, o); err != nil {
				return err
			}
		}
		return s.feedback.Create(ctx, f)
	})
	if err != nil {
		s.objects.discard(ctx, f.Files)
		return f, err
	}
	s.webhooks.FeedbackReceived(f)
	return f, nil
}

// List returns a product's feedback, newest first.
func (s *FeedbackService) List(ctx context.Context, product string) ([]repositories.Feedback, error) {
	return s.feedback.List(ctx, product)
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

// Delete deletes a piece of feedback for good, with its files, ending its
// group when fewer than two are left in it. It returns ErrFeedbackNotFound.
// docqet:implements capability:delete-feedback
func (s *FeedbackService) Delete(ctx context.Context, product, id string) error {
	f, err := s.get(ctx, product, id)
	if err != nil {
		return err
	}
	// As with any object, a file's bytes go before its record.
	for _, o := range f.Files {
		if err := s.objects.erase(ctx, o); err != nil {
			return err
		}
	}
	return s.uow.Do(ctx, func(ctx context.Context) error {
		f, err := s.get(ctx, product, id)
		if err != nil {
			return err
		}
		if err := s.move(ctx, &f, nil); err != nil {
			return err
		}
		if err := s.feedback.Delete(ctx, id); err != nil {
			return err
		}
		for _, o := range f.Files {
			if err := s.objects.objects.Delete(ctx, o.ID); err != nil {
				return err
			}
		}
		return nil
	})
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

// validateEmail checks f's address, which is only ever one person's, with no
// name or anything else around it.
func validateEmail(f *repositories.Feedback) error {
	if f.Email == "" {
		f.CanBeEmailed = false
		return nil
	}
	parsed, err := mail.ParseAddress(f.Email)
	if err != nil || parsed.Address != f.Email || len(f.Email) > maxEmail {
		return invalidFeedback("its email isn't an address")
	}
	return nil
}

// validateError checks e, if there is one, and takes NUL characters out of it.
func validateError(e *repositories.ErrorDetails) error {
	if e == nil {
		return nil
	}
	if e.Messages == nil {
		e.Messages = []repositories.AppMessage{}
	}
	if len(e.Messages) > maxAppMessages {
		return invalidFeedback("its error has more than %d messages", maxAppMessages)
	}
	limits := map[*string]int{&e.Message: maxErrorMessage, &e.Stack: maxStack, &e.Browser: maxShort}
	for i := range e.Messages {
		m := &e.Messages[i]
		if !slices.Contains(appMessageLevels, m.Level) {
			return invalidFeedback("one of its error's messages is none of %s", strings.Join(appMessageLevels, ", "))
		}
		limits[&m.Text] = maxAppMessage
	}
	for text, limit := range limits {
		*text = withoutNUL(*text)
		if utf8.RuneCountInString(*text) > limit {
			return invalidFeedback("something in its error is longer than %d characters", limit)
		}
	}
	return nil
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
