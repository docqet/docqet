package services

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/state"
)

var (
	// ErrInvalidUpdate is returned for an update or a release, or a change to
	// one, that can't be kept.
	ErrInvalidUpdate = errors.New("services: invalid update")
	// ErrUpdateNotFound is returned for an update a product doesn't have.
	ErrUpdateNotFound = errors.New("services: update not found")
	// ErrReleaseNotFound is returned for a release a product doesn't have.
	ErrReleaseNotFound = errors.New("services: release not found")
)

// How much one update can hold.
const (
	MaxUpdateFiles = 5
	maxTitle       = 80
	maxBody        = 2_000
	maxIntro       = 300
)

var (
	updateKinds = []string{"new", "improved", "fixed"}
	heading     = regexp.MustCompile(`(?m)^ {0,3}#{1,6}(\s|$)`)
	commitSHA   = regexp.MustCompile(`^[0-9a-f]{7,64}$`)
)

// UpdateService keeps what the team tells an app's users has changed, and
// gives those users what's been published of it.
type UpdateService struct {
	updates  repositories.UpdateRepository
	feedback repositories.FeedbackRepository
	objects  *ObjectService
	states   repositories.StateRepository
	uow      repositories.UnitOfWork
	now      func() time.Time
}

// NewUpdateService returns an UpdateService over updates, answering what's in
// feedback, with files in objects, for the projects in states, writing in
// uow's transactions.
func NewUpdateService(updates repositories.UpdateRepository, feedback repositories.FeedbackRepository, objects *ObjectService, states repositories.StateRepository, uow repositories.UnitOfWork) *UpdateService {
	return &UpdateService{updates: updates, feedback: feedback, objects: objects, states: states, uow: uow, now: time.Now}
}

// Published returns what a project's app shows its users: its published
// updates, newest first, and the published releases any of them are in. An
// update whose release isn't out yet is in none, as far as they can tell.
// docqet:implements rule:only-published-updates-show
func (s *UpdateService) Published(ctx context.Context, project state.ProjectKey) ([]repositories.Update, []repositories.Release, error) {
	all, err := s.updates.List(ctx, project.Product)
	if err != nil {
		return nil, nil, err
	}
	releases, err := s.updates.ListReleases(ctx, project.Product)
	if err != nil {
		return nil, nil, err
	}
	releases = slices.DeleteFunc(releases, func(r repositories.Release) bool {
		return r.Project != project || r.PublishedAt == nil
	})
	var updates []repositories.Update
	used := map[string]bool{}
	for _, u := range all {
		if u.Project != project || u.PublishedAt == nil {
			continue
		}
		if !slices.ContainsFunc(releases, func(r repositories.Release) bool { return r.ID == u.Release }) {
			u.Release = ""
		}
		used[u.Release] = true
		updates = append(updates, u)
	}
	releases = slices.DeleteFunc(releases, func(r repositories.Release) bool { return !used[r.ID] })
	return updates, releases, nil
}

// PublishedObject returns an object on one of a project's updates, or
// ErrObjectNotFound for any other, including one on an update that isn't
// published, or on feedback.
// docqet:implements rule:only-published-updates-show
func (s *UpdateService) PublishedObject(ctx context.Context, project state.ProjectKey, id string) (repositories.Object, error) {
	u, err := s.updates.GetByFile(ctx, project.Product, id)
	if errors.Is(err, repositories.ErrNotFound) {
		return repositories.Object{}, ErrObjectNotFound
	}
	if err != nil {
		return repositories.Object{}, err
	}
	if u.Project != project || u.PublishedAt == nil {
		return repositories.Object{}, ErrObjectNotFound
	}
	return s.objects.Get(ctx, project.Product, id)
}

// List returns a product's updates, drafts among them, newest first.
func (s *UpdateService) List(ctx context.Context, product string) ([]repositories.Update, error) {
	return s.updates.List(ctx, product)
}

// ListReleases returns a product's releases, drafts among them, newest first.
func (s *UpdateService) ListReleases(ctx context.Context, product string) ([]repositories.Release, error) {
	return s.updates.ListReleases(ctx, product)
}

// Draft keeps a new update, which nobody but the team sees until it's
// published. by is who's drafting it, or empty when nobody signed in.
// docqet:implements capability:write-an-update
func (s *UpdateService) Draft(ctx context.Context, project state.ProjectKey, change UpdateChange, by string) (u repositories.Update, err error) {
	u = repositories.Update{ID: newID(), Project: project, Kind: "new", DraftedBy: by, CreatedAt: s.now()}
	if err := s.projectApplied(ctx, project); err != nil {
		return u, err
	}
	return u, s.uow.Do(ctx, func(ctx context.Context) error {
		if err := s.apply(ctx, &u, change); err != nil {
			return err
		}
		return s.updates.Create(ctx, u)
	})
}

// UpdateChange is what the team changes of an update. Anything nil stays as it
// is. An empty Release is none.
type UpdateChange struct {
	Kind     *string
	Title    *string
	Body     *string
	Docs     *[]string
	Answers  *[]string
	AskedFor *bool
	Commits  *[]string
	// PublishWhenLive is refused where it could never happen: without a
	// commit, in a release, or once it's published.
	PublishWhenLive *bool
	Release         *string
}

// Edit changes an update, whether or not users can see it already.
// docqet:implements capability:write-an-update capability:relate-an-update
func (s *UpdateService) Edit(ctx context.Context, product, id string, change UpdateChange) (u repositories.Update, err error) {
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		if u, err = s.get(ctx, product, id); err != nil {
			return err
		}
		if err := s.apply(ctx, &u, change); err != nil {
			return err
		}
		return s.updates.Update(ctx, u)
	})
	return u, err
}

// apply makes change to u, and checks that what comes of it can be kept.
// docqet:implements rule:an-update-is-read-once
func (s *UpdateService) apply(ctx context.Context, u *repositories.Update, change UpdateChange) error {
	answered := u.Answers
	set(&u.Kind, change.Kind)
	set(&u.Title, change.Title)
	set(&u.Body, change.Body)
	set(&u.AskedFor, change.AskedFor)
	set(&u.Release, change.Release)
	set(&u.PublishWhenLive, change.PublishWhenLive)
	if u.Release != "" && change.PublishWhenLive == nil {
		// A release is always published by hand, with all that's in it.
		u.PublishWhenLive = false
	}
	u.Title, u.Body = cleanText(u.Title), cleanText(u.Body)
	for to, list := range map[*[]string]*[]string{&u.Docs: change.Docs, &u.Answers: change.Answers, &u.Commits: change.Commits} {
		if list != nil {
			*to = distinct(*list)
		}
		if len(*to) > maxListed {
			return invalidUpdate("it has more than %d docs, pieces of feedback or commits", maxListed)
		}
	}
	switch {
	case !slices.Contains(updateKinds, u.Kind):
		return invalidUpdate("its kind is none of %s", strings.Join(updateKinds, ", "))
	case u.Title == "":
		return invalidUpdate("it needs a title")
	case strings.ContainsAny(u.Title, "\r\n"):
		return invalidUpdate("its title is more than one line")
	case utf8.RuneCountInString(u.Title) > maxTitle:
		return invalidUpdate("its title is longer than %d characters", maxTitle)
	case utf8.RuneCountInString(u.Body) > maxBody:
		return invalidUpdate("it's longer than %d characters", maxBody)
	case heading.MatchString(u.Body):
		return invalidUpdate("it has a heading: use lists and short paragraphs")
	case u.PublishWhenLive && u.PublishedAt != nil:
		return invalidUpdate("it's published already, so it can't be published once it's live")
	case u.PublishWhenLive && u.Release != "":
		return invalidUpdate("it's in a release, which is always published by hand")
	case u.PublishWhenLive && len(u.Commits) == 0:
		return invalidUpdate("it names no commit, so nothing says when it's live")
	}
	for _, ref := range u.Docs {
		if !docRefPattern.MatchString(ref) {
			return invalidUpdate("%q isn't a reference to a doc, such as capability:check-out", ref)
		}
	}
	for _, sha := range u.Commits {
		if !commitSHA.MatchString(sha) {
			return invalidUpdate("%q isn't a commit's SHA", sha)
		}
	}
	if change.Answers != nil {
		// What it answered already stays, since a group ends when it's down to
		// one piece.
		added := slices.DeleteFunc(slices.Clone(u.Answers), func(id string) bool { return slices.Contains(answered, id) })
		if err := s.checkAnswers(ctx, u.Project.Product, added); err != nil {
			return err
		}
	}
	if change.Release != nil && u.Release != "" {
		r, err := s.getRelease(ctx, u.Project.Product, u.Release)
		if err != nil {
			return err
		}
		if r.Project != u.Project {
			return invalidUpdate("that release is another project's")
		}
	}
	return nil
}

// checkAnswers checks that each ID is a piece of the product's feedback, or a
// group of it.
func (s *UpdateService) checkAnswers(ctx context.Context, product string, ids []string) error {
	for _, id := range ids {
		_, err := s.feedback.Get(ctx, product, id)
		if errors.Is(err, repositories.ErrNotFound) {
			_, err = s.feedback.GetGroup(ctx, product, id)
		}
		if errors.Is(err, repositories.ErrNotFound) {
			return invalidUpdate("there's no feedback %q", id)
		}
		if err != nil {
			return err
		}
	}
	return nil
}

// Publish shows an update to the app's users, dated now. One already
// published stays as it is. With closeFeedback, what it answers is closed.
// docqet:implements capability:publish-an-update
func (s *UpdateService) Publish(ctx context.Context, product, id, by string, closeFeedback bool) (u repositories.Update, err error) {
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		if u, err = s.get(ctx, product, id); err != nil {
			return err
		}
		return s.publish(ctx, &u, s.now(), by, closeFeedback)
	})
	return u, err
}

func (s *UpdateService) publish(ctx context.Context, u *repositories.Update, at time.Time, by string, closeFeedback bool) error {
	if u.PublishedAt == nil {
		// Taken back later, it stays a draft until someone says otherwise.
		u.PublishedAt, u.PublishedBy, u.PublishWhenLive = &at, by, false
		if err := s.updates.Update(ctx, *u); err != nil {
			return err
		}
	}
	if !closeFeedback || len(u.Answers) == 0 {
		return nil
	}
	all, err := s.feedback.List(ctx, u.Project.Product)
	if err != nil {
		return err
	}
	for _, f := range all {
		answered := slices.Contains(u.Answers, f.ID) || f.Group != nil && slices.Contains(u.Answers, f.Group.ID)
		if !answered || f.Closed {
			continue
		}
		f.Closed = true
		if err := s.feedback.Update(ctx, f); err != nil {
			return err
		}
	}
	return nil
}

// TakeBack makes a published update a draft again, so users no longer see it.
// docqet:implements capability:publish-an-update
func (s *UpdateService) TakeBack(ctx context.Context, product, id string) (u repositories.Update, err error) {
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		if u, err = s.get(ctx, product, id); err != nil {
			return err
		}
		return s.takeBack(ctx, &u)
	})
	return u, err
}

func (s *UpdateService) takeBack(ctx context.Context, u *repositories.Update) error {
	u.PublishedAt, u.PublishedBy = nil, ""
	return s.updates.Update(ctx, *u)
}

// Delete deletes a draft and its files. One that users can see has to be taken
// back first.
func (s *UpdateService) Delete(ctx context.Context, product, id string) error {
	draft := func(ctx context.Context) (repositories.Update, error) {
		u, err := s.get(ctx, product, id)
		if err == nil && u.PublishedAt != nil {
			err = invalidUpdate("it's published: take it back before deleting it")
		}
		return u, err
	}
	u, err := draft(ctx)
	if err != nil {
		return err
	}
	for _, f := range u.Files {
		if err := s.objects.erase(ctx, f.Object); err != nil {
			return err
		}
	}
	return s.uow.Do(ctx, func(ctx context.Context) error {
		u, err := draft(ctx)
		if err != nil {
			return err
		}
		if err := s.updates.Delete(ctx, id); err != nil {
			return err
		}
		for _, f := range u.Files {
			if err := s.objects.objects.Delete(ctx, f.ID); err != nil {
				return err
			}
		}
		return nil
	})
}

// AddFile puts an image or video, already uploaded for the update's project,
// on an update. An object is only ever on one thing, so taking it off that
// deletes it, and a picture on feedback never reaches an app's users.
// docqet:implements capability:write-an-update
func (s *UpdateService) AddFile(ctx context.Context, product, id, object, description string) (u repositories.Update, err error) {
	description = cleanText(description)
	switch {
	case description == "":
		return u, invalidUpdate("say what the file shows, for people who can't see it")
	case utf8.RuneCountInString(description) > maxShort:
		return u, invalidUpdate("the file's description is longer than %d characters", maxShort)
	}
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		if u, err = s.get(ctx, product, id); err != nil {
			return err
		}
		o, err := s.objects.Get(ctx, product, object)
		if err != nil {
			return err
		}
		used, err := s.objects.objects.InUse(ctx, object)
		switch {
		case err != nil:
			return err
		case o.Project != u.Project:
			return invalidUpdate("the file was uploaded for another project")
		case used:
			return invalidUpdate("the file is already on something: upload it again")
		case !slices.Contains(shownTypes, o.ContentType):
			return invalidUpdate("only images (PNG, JPEG, GIF, WebP) and videos (MP4, WebM) can be attached")
		case len(u.Files) >= MaxUpdateFiles:
			return invalidUpdate("it has %d files, the most it can", MaxUpdateFiles)
		}
		if err := s.updates.AddFile(ctx, id, object, description); err != nil {
			return err
		}
		u, err = s.get(ctx, product, id)
		return err
	})
	return u, err
}

// RemoveFile takes a file off an update, and deletes it. It returns
// ErrObjectNotFound for one that isn't on it.
func (s *UpdateService) RemoveFile(ctx context.Context, product, id, object string) (u repositories.Update, err error) {
	if u, err = s.get(ctx, product, id); err != nil {
		return u, err
	}
	i := slices.IndexFunc(u.Files, func(f repositories.UpdateFile) bool { return f.ID == object })
	if i < 0 {
		return u, ErrObjectNotFound
	}
	if err := s.objects.erase(ctx, u.Files[i].Object); err != nil {
		return u, err
	}
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		if err := s.updates.RemoveFile(ctx, id, object); err != nil {
			return err
		}
		if err := s.objects.objects.Delete(ctx, object); err != nil {
			return err
		}
		u, err = s.get(ctx, product, id)
		return err
	})
	return u, err
}

// ReleaseChange is what the team changes of a release. Anything nil stays as
// it is.
type ReleaseChange struct {
	Name  *string
	Intro *string
}

// StartRelease keeps a new release, a draft with nothing in it.
// docqet:implements capability:group-updates-into-a-release
func (s *UpdateService) StartRelease(ctx context.Context, project state.ProjectKey, change ReleaseChange) (repositories.Release, error) {
	r := repositories.Release{ID: newID(), Project: project, CreatedAt: s.now()}
	if err := s.projectApplied(ctx, project); err != nil {
		return r, err
	}
	if err := changeRelease(&r, change); err != nil {
		return r, err
	}
	return r, s.updates.CreateRelease(ctx, r)
}

// EditRelease changes a release's name or introduction.
func (s *UpdateService) EditRelease(ctx context.Context, product, id string, change ReleaseChange) (r repositories.Release, err error) {
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		if r, err = s.getRelease(ctx, product, id); err != nil {
			return err
		}
		if err := changeRelease(&r, change); err != nil {
			return err
		}
		return s.updates.UpdateRelease(ctx, r)
	})
	return r, err
}

// PublishRelease shows a release to the app's users, with every update in it.
// One already published keeps its date, and any drafts added since go out.
// docqet:implements capability:group-updates-into-a-release
func (s *UpdateService) PublishRelease(ctx context.Context, product, id, by string, closeFeedback bool) (r repositories.Release, err error) {
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		in, err := s.inRelease(ctx, product, id, &r)
		if err != nil {
			return err
		}
		if len(in) == 0 {
			return invalidUpdate("the release has no updates in it")
		}
		now := s.now()
		for _, u := range in {
			if err := s.publish(ctx, &u, now, by, closeFeedback); err != nil {
				return err
			}
		}
		if r.PublishedAt == nil {
			r.PublishedAt = &now
		}
		return s.updates.UpdateRelease(ctx, r)
	})
	return r, err
}

// TakeBackRelease makes a release and every update in it drafts again.
// docqet:implements capability:group-updates-into-a-release
func (s *UpdateService) TakeBackRelease(ctx context.Context, product, id string) (r repositories.Release, err error) {
	err = s.uow.Do(ctx, func(ctx context.Context) error {
		in, err := s.inRelease(ctx, product, id, &r)
		if err != nil {
			return err
		}
		for _, u := range in {
			if err := s.takeBack(ctx, &u); err != nil {
				return err
			}
		}
		r.PublishedAt = nil
		return s.updates.UpdateRelease(ctx, r)
	})
	return r, err
}

// DeleteRelease deletes a draft release, leaving its updates in none.
func (s *UpdateService) DeleteRelease(ctx context.Context, product, id string) error {
	return s.uow.Do(ctx, func(ctx context.Context) error {
		r, err := s.getRelease(ctx, product, id)
		if err != nil {
			return err
		}
		if r.PublishedAt != nil {
			return invalidUpdate("the release is published: take it back before deleting it")
		}
		return s.updates.DeleteRelease(ctx, id)
	})
}

// inRelease reads a release into r, and returns the updates in it.
func (s *UpdateService) inRelease(ctx context.Context, product, id string, r *repositories.Release) ([]repositories.Update, error) {
	var err error
	if *r, err = s.getRelease(ctx, product, id); err != nil {
		return nil, err
	}
	all, err := s.updates.List(ctx, product)
	return slices.DeleteFunc(all, func(u repositories.Update) bool { return u.Release != id }), err
}

func changeRelease(r *repositories.Release, change ReleaseChange) error {
	set(&r.Name, change.Name)
	set(&r.Intro, change.Intro)
	r.Name, r.Intro = cleanText(r.Name), cleanText(r.Intro)
	switch {
	case r.Name == "":
		return invalidUpdate("a release needs a name")
	case utf8.RuneCountInString(r.Name) > maxTitle:
		return invalidUpdate("the release's name is longer than %d characters", maxTitle)
	case utf8.RuneCountInString(r.Intro) > maxIntro:
		return invalidUpdate("the release's introduction is longer than %d characters", maxIntro)
	}
	return nil
}

// projectApplied returns ErrProjectNotFound for a project with nothing applied.
func (s *UpdateService) projectApplied(ctx context.Context, project state.ProjectKey) error {
	_, err := s.states.GetLatestCommit(ctx, project)
	if errors.Is(err, repositories.ErrNotFound) {
		return ErrProjectNotFound
	}
	return err
}

func (s *UpdateService) get(ctx context.Context, product, id string) (repositories.Update, error) {
	u, err := s.updates.Get(ctx, product, id)
	if errors.Is(err, repositories.ErrNotFound) {
		return u, ErrUpdateNotFound
	}
	return u, err
}

func (s *UpdateService) getRelease(ctx context.Context, product, id string) (repositories.Release, error) {
	r, err := s.updates.GetRelease(ctx, product, id)
	if errors.Is(err, repositories.ErrNotFound) {
		return r, ErrReleaseNotFound
	}
	return r, err
}

// set sets to to what value says, when it says anything.
func set[T any](to, value *T) {
	if value != nil {
		*to = *value
	}
}

func invalidUpdate(format string, args ...any) error {
	return fmt.Errorf("%w: %s", ErrInvalidUpdate, fmt.Sprintf(format, args...))
}
