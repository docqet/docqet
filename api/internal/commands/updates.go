package commands

import (
	"context"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"text/tabwriter"
	"time"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/client"
	"github.com/docqet/docqet/api/internal/git"
	"github.com/docqet/docqet/api/internal/services"
)

// UpdatesCommand views, writes and publishes the updates a server keeps.
func UpdatesCommand() *cli.Command {
	return &cli.Command{
		Name:     "updates",
		Category: onServer,
		Usage:    "Write and publish what an app's users are told has changed (Prototype)",
		Description: `Updates are kept on the server, never in the repository, so every one of these
needs one that keeps them, signed in with docqet login when it has sign-in.
Name an update or a release by its ID, or by the end of it, as list shows.`,
		Commands: []*cli.Command{
			updatesListCommand(),
			updatesShowCommand(),
			updatesPendingCommand(),
			updatesDraftCommand(),
			updatesEditCommand(),
			updatesAttachCommand(),
			updatesStartReleaseCommand(),
			updatesPublishCommand(),
			updatesTakeBackCommand(),
		},
		Action: func(_ context.Context, cmd *cli.Command) error {
			const all = "list, show, pending, draft, edit, attach, start-release, publish or take-back"
			if arg := cmd.Args().First(); arg != "" {
				return fmt.Errorf("updates has no %q: it's %s", arg, all)
			}
			return errors.New("updates needs what to do: " + all)
		},
	}
}

// updatesHere is this project, and what its product's users are told.
type updatesHere struct {
	feedbackHere
	updates  []client.Update
	releases []client.Release
}

func readUpdatesHere(ctx context.Context, cmd *cli.Command) (updatesHere, error) {
	h, on, err := readServerHere(ctx, cmd)
	if err != nil {
		return updatesHere{}, err
	}
	if !on.Updates {
		return updatesHere{}, fmt.Errorf("%s doesn't keep updates: they're a prototype, on only when the server is started with FEATURE_UPDATES_ENABLED=true", h.server)
	}
	u := updatesHere{feedbackHere: h}
	return u, u.read(ctx)
}

// read reads every update and release, as they are now.
func (h *updatesHere) read(ctx context.Context) (err error) {
	if h.updates, err = h.srv.ListUpdates(ctx, h.key.Product); err != nil {
		return err
	}
	h.releases, err = h.srv.ListReleases(ctx, h.key.Product)
	return err
}

// line says what's being read, as every read's first line does.
func (h updatesHere) line() string {
	return fmt.Sprintf("%s · updates on %s", h.key.Product, h.server)
}

// find returns the one update or release arg names, the other being nil.
func (h updatesHere) find(arg string) (*client.Update, *client.Release, error) {
	var (
		update  *client.Update
		release *client.Release
		n       int
	)
	for i, u := range h.updates {
		if named(u.ID, arg) {
			update, n = &h.updates[i], n+1
		}
	}
	for i, r := range h.releases {
		if named(r.ID, arg) {
			release, n = &h.releases[i], n+1
		}
	}
	switch n {
	case 0:
		return nil, nil, fmt.Errorf("there's no update or release %q: docqet updates list shows each one's ID", arg)
	case 1:
		return update, release, nil
	default:
		return nil, nil, fmt.Errorf("%q names more than one: give more of its ID", arg)
	}
}

// in returns the updates in a release.
func (h updatesHere) in(release string) []client.Update {
	return slices.DeleteFunc(slices.Clone(h.updates), func(u client.Update) bool { return u.Release == nil || *u.Release != release })
}

// updatesListCommand lists updates: all of the product's, or what's about a
// doc.
// docqet:implements capability:view-updates
func updatesListCommand() *cli.Command {
	return &cli.Command{
		Name:         "list",
		Usage:        "Updates, newest first, drafts among them",
		ArgValidator: maxArgs(0),
		Flags: []cli.Flag{
			&cli.StringSliceFlag{Name: "on", Usage: "only what's about `REF`, such as capability:check-out"},
			&cli.BoolFlag{Name: "drafts", Usage: "only what users can't see yet"},
			productOnly(),
		},
		Action: func(ctx context.Context, cmd *cli.Command) error {
			h, err := readUpdatesHere(ctx, cmd)
			if err != nil {
				return err
			}
			about, err := h.refs(cmd.StringSlice("on"))
			if err != nil {
				return err
			}
			items := slices.DeleteFunc(slices.Clone(h.updates), func(u client.Update) bool {
				onIt := len(about) == 0 || slices.ContainsFunc(u.Docs, func(ref string) bool { return slices.Contains(about, ref) })
				return !onIt || cmd.Bool("drafts") && u.PublishedAt != nil
			})
			releases := h.releases
			if len(about) > 0 || cmd.Bool("drafts") {
				releases = slices.DeleteFunc(slices.Clone(releases), func(r client.Release) bool {
					return !slices.ContainsFunc(items, func(u client.Update) bool { return u.Release != nil && *u.Release == r.ID })
				})
			}
			return h.print(cmd, items, releases)
		},
	}
}

// print lists updates and releases.
func (h updatesHere) print(cmd *cli.Command, updates []client.Update, releases []client.Release) error {
	out := h.writer(cmd.Root().Writer)
	if cmd.Bool("json") {
		writeJSON(out, map[string]any{
			"server": h.server, "product": h.key.Product,
			"updates": append([]client.Update{}, updates...), "releases": append([]client.Release{}, releases...),
		})
		return nil
	}
	_, _ = fmt.Fprintf(out, "%s\n", h.line())
	if len(updates)+len(releases) == 0 {
		_, _ = fmt.Fprintln(out, "\nNo updates match.")
		return nil
	}
	_, _ = fmt.Fprintln(out)
	tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
	for _, u := range updates {
		in := ""
		if u.Release != nil {
			in = "in " + shortOf(*u.Release)
		}
		_, _ = fmt.Fprintf(tw, "%s\t%s\t%s\t%s\t%s\t%s\n", shortOf(u.ID), u.Kind, stateOfUpdate(u), oneLine(clean(u.Title), 80), strings.Join(u.Docs, ", "), in)
	}
	for _, r := range releases {
		n := len(h.in(r.ID))
		holds := fmt.Sprintf("%d updates", n)
		if n == 1 {
			holds = "1 update"
		}
		_, _ = fmt.Fprintf(tw, "%s\trelease\t%s\t%s\t\t%s\n", shortOf(r.ID), publishedOn(r.PublishedAt), oneLine(clean(r.Name), 80), holds)
	}
	return tw.Flush()
}

func stateOfUpdate(u client.Update) string {
	if u.PublishWhenLive {
		return "draft, when live"
	}
	return publishedOn(u.PublishedAt)
}

func publishedOn(at *time.Time) string {
	if at == nil {
		return "draft"
	}
	return at.Local().Format(time.DateOnly)
}

// updatesShowCommand shows an update or a release in full.
// docqet:implements capability:view-updates
func updatesShowCommand() *cli.Command {
	return &cli.Command{
		Name:         "show",
		Usage:        "One update in full, or a release with what's in it",
		ArgsUsage:    "<id>",
		ArgValidator: maxArgs(1),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			if !cmd.Args().Present() {
				return errors.New("show needs an update's ID, or a release's")
			}
			h, err := readUpdatesHere(ctx, cmd)
			if err != nil {
				return err
			}
			u, r, err := h.find(cmd.Args().First())
			if err != nil {
				return err
			}
			if r != nil {
				return h.print(cmd, h.in(r.ID), []client.Release{*r})
			}
			out := h.writer(cmd.Root().Writer)
			if cmd.Bool("json") {
				writeJSON(out, u)
				return nil
			}
			_, _ = fmt.Fprintf(out, "%s\n\n", h.line())
			printUpdate(out, *u)
			return nil
		},
	}
}

func printUpdate(out io.Writer, u client.Update) {
	_, _ = fmt.Fprintln(out, u.ID)
	tw := tabwriter.NewWriter(out, 0, 0, 2, ' ', 0)
	field := func(name, value string) {
		if value != "" {
			_, _ = fmt.Fprintf(tw, "  %s\t%s\n", name, oneLine(clean(value), 500))
		}
	}
	field("title", u.Title)
	field("kind", u.Kind)
	field("published", stateOfUpdate(u))
	field("published by", u.PublishedBy)
	field("drafted by", u.DraftedBy)
	field("about", strings.Join(u.Docs, ", "))
	field("answers", strings.Join(u.Answers, ", "))
	if u.AskedFor {
		field("users told", "that people asked for it")
	}
	field("commits", strings.Join(u.Commits, ", "))
	if u.Release != nil {
		field("release", *u.Release)
	}
	for _, f := range u.Files {
		field("attached", f.Name+": "+f.Description)
	}
	_ = tw.Flush()
	if u.Body != "" {
		_, _ = fmt.Fprintf(out, "\n%s\n", clean(u.Body))
	}
}

// updatesPendingCommand lists the commits no update is from. Which of them
// users would notice is for whoever reads it to say.
// docqet:implements capability:write-an-update
func updatesPendingCommand() *cli.Command {
	return &cli.Command{
		Name:  "pending",
		Usage: "Commits no update names yet, newest first",
		Description: `Compares this project's history with its updates on the server, drafts among
them. It starts after the newest commit one of them names, so an older commit
that never got an update isn't listed: look further back with --base. Most
commits need no update. One whose SHA changed after its update was drafted, as
a squash or rebase does, is listed again. Nothing is sent to the server.`,
		ArgValidator: maxArgs(0),
		Flags:        []cli.Flag{&cli.StringFlag{Name: "base", Usage: "every commit since `REV`, such as the last release's tag"}},
		Action: func(ctx context.Context, cmd *cli.Command) error {
			h, err := readUpdatesHere(ctx, cmd)
			if err != nil {
				return err
			}
			// Another project's update tells its own app's users, not this one's.
			var told []string
			for _, u := range h.updates {
				if u.Project == h.key.Project {
					told = append(told, u.Commits...)
				}
			}
			isTold := func(sha string) bool {
				return slices.ContainsFunc(told, func(t string) bool { return strings.HasPrefix(sha, t) })
			}
			var base string
			if cmd.IsSet("base") {
				base, err = git.Resolve(ctx, h.root, cmd.String("base"))
			} else {
				base, err = lastTold(ctx, h.root, isTold)
			}
			if err != nil {
				return err
			}
			commits, err := git.Log(ctx, h.root, base)
			if err != nil {
				return err
			}
			commits = slices.DeleteFunc(commits, func(c git.Entry) bool { return isTold(c.SHA) })

			out := h.writer(cmd.Root().Writer)
			if cmd.Bool("json") {
				writeJSON(out, map[string]any{"server": h.server, "project": h.key.Project, "base": base, "commits": append([]git.Entry{}, commits...)})
				return nil
			}
			_, _ = fmt.Fprintf(out, "%s · since %s\n\n", h.line(), base[:10])
			if len(commits) == 0 {
				_, _ = fmt.Fprintln(out, "No commits are pending.")
				return nil
			}
			for _, c := range commits {
				_, _ = fmt.Fprintf(out, "%s  %s  %s\n", c.SHA[:10], c.CommittedAt.Local().Format(time.DateOnly), oneLine(clean(c.Subject), 100))
			}
			return nil
		},
	}
}

// lastTold is the newest commit in root's history that isTold says an update
// names.
func lastTold(ctx context.Context, root string, isTold func(sha string) bool) (string, error) {
	history, err := git.History(ctx, root, "HEAD")
	if err != nil {
		return "", err
	}
	i := slices.IndexFunc(history, isTold)
	if i < 0 {
		return "", errors.New("no update names a commit in this history: say where to start with --base REV, such as a tag")
	}
	return history[i], nil
}

// updateFlags are what draft and edit both set.
func updateFlags() []cli.Flag {
	return []cli.Flag{
		&cli.StringFlag{Name: "kind", Usage: "what it is, `KIND`: new, improved or fixed"},
		&cli.StringFlag{Name: "more", Usage: "a few sentences of `MARKDOWN`, with lists and links but no headings"},
		&cli.StringSliceFlag{Name: "on", Usage: "a doc it changed something in, `REF`, such as capability:check-out"},
		&cli.StringSliceFlag{Name: "answers", Usage: "feedback it answers, by the `ID` of a piece or a group"},
		&cli.BoolFlag{Name: "asked-for", Usage: "tell users that people asked for it, never who or how many"},
		&cli.StringSliceFlag{Name: "commit", Usage: "a commit that made the change, by `SHA`"},
		&cli.BoolFlag{Name: "when-live", Usage: "publish it once all its commits are live, as publish --live says. --when-live=false stops that"},
		&cli.StringFlag{Name: "release", Usage: "put it in release `ID`, or none to take it out of the one it's in"},
		productOnly(),
	}
}

// changeFrom is what cmd's flags change of was, whose lists are added to.
func (h updatesHere) changeFrom(ctx context.Context, cmd *cli.Command, was client.Update) (client.UpdateChange, error) {
	var c client.UpdateChange
	text := func(flag string, to **string) {
		if cmd.IsSet(flag) {
			v := cmd.String(flag)
			*to = &v
		}
	}
	text("kind", &c.Kind)
	text("more", &c.Body)
	if cmd.IsSet("asked-for") {
		asked := cmd.Bool("asked-for")
		c.AskedFor = &asked
	}
	if cmd.IsSet("when-live") {
		whenLive := cmd.Bool("when-live")
		c.PublishWhenLive = &whenLive
	}
	add := func(to **[]string, old, more []string) {
		if len(more) > 0 {
			all := slices.Concat(old, more)
			*to = &all
		}
	}
	on, err := h.refs(cmd.StringSlice("on"))
	if err != nil {
		return c, err
	}
	add(&c.Docs, was.Docs, on)
	add(&c.Commits, was.Commits, cmd.StringSlice("commit"))
	if args := cmd.StringSlice("answers"); len(args) > 0 {
		answers, err := h.answers(ctx, args)
		if err != nil {
			return c, err
		}
		add(&c.Answers, was.Answers, answers)
	}
	if arg := cmd.String("release"); arg == noType {
		c.Release = orEmpty(arg)
	} else if arg != "" {
		_, r, err := h.find(arg)
		if err != nil {
			return c, err
		}
		if r == nil {
			return c, fmt.Errorf("%q is an update, not a release", arg)
		}
		c.Release = &r.ID
	}
	return c, nil
}

// answers is the whole ID of each piece or group of feedback args name.
func (h updatesHere) answers(ctx context.Context, args []string) ([]string, error) {
	all, err := h.srv.ListFeedback(ctx, h.key.Product)
	if err != nil {
		return nil, fmt.Errorf("reading the feedback it answers: %w", err)
	}
	var ids []string
	for _, arg := range args {
		found, err := pieces(all, []string{arg})
		if err != nil {
			return nil, err
		}
		id := found[0].ID
		if !named(id, arg) {
			id = found[0].Group.ID
		}
		ids = append(ids, id)
	}
	return ids, nil
}

// updatesDraftCommand drafts an update.
// docqet:implements capability:write-an-update capability:relate-an-update
func updatesDraftCommand() *cli.Command {
	return &cli.Command{
		Name:      "draft",
		Usage:     "Draft what a change means for the app's users",
		ArgsUsage: "<title>",
		Description: `Keeps an update that only the team sees until it's published. Its title is one
plain line, at most 80 characters, in the users' words: what they can do now,
not what was built. Most changes need none. Anyone with the app's key can read
one once it's published, so nothing private goes in it.`,
		ArgValidator: maxArgs(1),
		Flags:        updateFlags(),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			title := cmd.Args().First()
			if strings.TrimSpace(title) == "" || !cmd.IsSet("kind") {
				return errors.New("draft needs a title, in quotes, and --kind new, improved or fixed")
			}
			h, err := readUpdatesHere(ctx, cmd)
			if err != nil {
				return err
			}
			change, err := h.changeFrom(ctx, cmd, client.Update{})
			if err != nil {
				return err
			}
			change.Project, change.Title = h.key.Project, &title
			u, err := h.srv.DraftUpdate(ctx, h.key.Product, change)
			if errors.Is(err, client.ErrNotFound) {
				return fmt.Errorf("%s has nothing for %s yet: run docqet apply first", h.server, h.key)
			}
			if err != nil {
				return err
			}
			return h.done(ctx, cmd, u.ID)
		},
	}
}

// updatesEditCommand changes an update, whether or not it's published.
// docqet:implements capability:write-an-update capability:relate-an-update capability:group-updates-into-a-release
func updatesEditCommand() *cli.Command {
	return &cli.Command{
		Name:         "edit",
		Usage:        "Change an update, even one users can already see",
		ArgsUsage:    "<id>",
		Description:  "What --on, --answers and --commit name is added to what's there. Take any off in the UI.",
		ArgValidator: maxArgs(1),
		Flags:        append([]cli.Flag{&cli.StringFlag{Name: "title", Usage: "one plain `LINE`, at most 80 characters"}}, updateFlags()...),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			h, u, _, err := namedUpdate(ctx, cmd)
			if err != nil {
				return err
			}
			if u == nil {
				return errors.New("edit takes an update: change a release's name or introduction in the UI")
			}
			change, err := h.changeFrom(ctx, cmd, *u)
			if err != nil {
				return err
			}
			if cmd.IsSet("title") {
				title := cmd.String("title")
				change.Title = &title
			}
			if change == (client.UpdateChange{}) {
				return errors.New("edit needs what to change: see docqet updates edit --help")
			}
			if _, err := h.srv.EditUpdate(ctx, h.key.Product, u.ID, change); err != nil {
				return err
			}
			return h.done(ctx, cmd, u.ID)
		},
	}
}

// updatesAttachCommand puts an image or video on an update.
// docqet:implements capability:write-an-update
func updatesAttachCommand() *cli.Command {
	return &cli.Command{
		Name:      "attach",
		Usage:     "Put an image or video on an update, even one users can already see",
		ArgsUsage: "<id> <file>",
		Description: `Up to 5 on an update, 10 MB each: PNG, JPEG, GIF, WebP, MP4 or WebM. It's kept
as it is, a photo's location included, and anyone with the app's key can see it
once the update is published, so show no real person's data. Take one off in
the UI.`,
		ArgValidator: maxArgs(2),
		Flags:        []cli.Flag{&cli.StringFlag{Name: "description", Usage: "what it shows, in `WORDS`, for people who can't see it"}},
		Action: func(ctx context.Context, cmd *cli.Command) error {
			path, description := cmd.Args().Get(1), cmd.String("description")
			if path == "" || strings.TrimSpace(description) == "" {
				return errors.New("attach needs an update's ID, a file, and --description saying what it shows")
			}
			info, err := os.Stat(path)
			if err != nil {
				return err
			}
			if info.Size() > services.MaxObjectBytes {
				return fmt.Errorf("%s is over %d MB", path, services.MaxObjectBytes>>20)
			}
			data, err := os.ReadFile(path)
			if err != nil {
				return err
			}
			h, u, _, err := namedUpdate(ctx, cmd)
			if err != nil {
				return err
			}
			if u == nil {
				return errors.New("attach takes an update: a release has no images or videos of its own")
			}
			if err := h.srv.AttachFile(ctx, h.key.Product, u.Project, u.ID, filepath.Base(path), description, data); err != nil {
				return err
			}
			return h.done(ctx, cmd, u.ID)
		},
	}
}

// namedUpdate is this project, and the update or release cmd's argument names.
func namedUpdate(ctx context.Context, cmd *cli.Command) (updatesHere, *client.Update, *client.Release, error) {
	if !cmd.Args().Present() {
		return updatesHere{}, nil, nil, fmt.Errorf("%s needs an ID, as docqet updates list shows", cmd.Name)
	}
	h, err := readUpdatesHere(ctx, cmd)
	if err != nil {
		return h, nil, nil, err
	}
	u, r, err := h.find(cmd.Args().First())
	return h, u, r, err
}

// done prints the update or release a command changed, as it is now.
func (h updatesHere) done(ctx context.Context, cmd *cli.Command, id string) error {
	if err := h.read(ctx); err != nil {
		return err
	}
	u, r, err := h.find(id)
	if err != nil {
		return err
	}
	if r != nil {
		return h.print(cmd, h.in(r.ID), []client.Release{*r})
	}
	return h.print(cmd, []client.Update{*u}, nil)
}

// updatesStartReleaseCommand starts a release.
// docqet:implements capability:group-updates-into-a-release
func updatesStartReleaseCommand() *cli.Command {
	return &cli.Command{
		Name:         "start-release",
		Usage:        "Start a release, to put updates in with draft or edit --release",
		ArgsUsage:    "<name>",
		ArgValidator: maxArgs(1),
		Flags:        []cli.Flag{&cli.StringFlag{Name: "intro", Usage: "a `LINE` or two to introduce it"}},
		Action: func(ctx context.Context, cmd *cli.Command) error {
			name := cmd.Args().First()
			if strings.TrimSpace(name) == "" {
				return errors.New(`start-release needs a name, such as "4.12" or "Winter release"`)
			}
			h, err := readUpdatesHere(ctx, cmd)
			if err != nil {
				return err
			}
			r, err := h.srv.StartRelease(ctx, h.key.Product, h.key.Project, name, cmd.String("intro"))
			if err != nil {
				return err
			}
			return h.done(ctx, cmd, r.ID)
		},
	}
}

// updatesPublishCommand publishes an update, or a release with all in it.
// docqet:implements capability:publish-an-update capability:group-updates-into-a-release
func updatesPublishCommand() *cli.Command {
	return &cli.Command{
		Name:      "publish",
		Usage:     "Show an update to the app's users, or a release with every update in it",
		ArgsUsage: "[<id>]",
		Description: `Publish once users have the change. An agent does it only when the person it's
working for says to.

--live is for the pipeline that deploys the app, run once a deploy succeeds,
with the commit deployed. It publishes this project's drafts marked
--when-live, once every commit each names is in that commit's history, and says
which still wait. One in a release never is. It needs the whole history, not a
shallow clone. Running it again is harmless.`,
		ArgValidator: maxArgs(1),
		Flags: []cli.Flag{
			&cli.StringFlag{Name: "live", Usage: "in place of an ID, publish what's marked --when-live and is live now that `REV` is"},
			&cli.BoolFlag{Name: "dry-run", Usage: "with --live, show what would be published, without publishing it"},
			&cli.BoolFlag{Name: "close-feedback", Usage: "close the feedback it answers too"},
		},
		Action: func(ctx context.Context, cmd *cli.Command) error {
			switch {
			case cmd.IsSet("live") && cmd.Args().Present():
				return errors.New("give an ID or --live: only one of them")
			case cmd.IsSet("live"):
				return publishLive(ctx, cmd)
			case cmd.Bool("dry-run"):
				return errors.New("--dry-run goes with --live")
			}
			h, u, r, err := namedUpdate(ctx, cmd)
			if err != nil {
				return err
			}
			if r != nil {
				if err := h.srv.PublishRelease(ctx, h.key.Product, r.ID, cmd.Bool("close-feedback")); err != nil {
					return err
				}
				return h.done(ctx, cmd, r.ID)
			}
			if err := h.srv.PublishUpdate(ctx, h.key.Product, u.ID, cmd.Bool("close-feedback")); err != nil {
				return err
			}
			return h.done(ctx, cmd, u.ID)
		},
	}
}

// waitingUpdate is an update marked to publish once it's live that isn't, and
// which of its commits aren't.
type waitingUpdate struct {
	client.Update
	NotLive []string `json:"notLive"`
}

// publishLive publishes what's marked to be published once it's live, and is,
// now that --live's commit is.
// docqet:implements capability:publish-an-update
// docqet:tradeoff pipelines-say-whats-live
func publishLive(ctx context.Context, cmd *cli.Command) error {
	h, err := readUpdatesHere(ctx, cmd)
	if err != nil {
		return err
	}
	live, err := git.Resolve(ctx, h.root, cmd.String("live"))
	if err != nil {
		return err
	}
	history, err := git.History(ctx, h.root, live)
	if err != nil {
		return err
	}
	published, waiting, dry := []client.Update{}, []waitingUpdate{}, cmd.Bool("dry-run")
	for _, u := range h.updates {
		if !u.PublishWhenLive || u.Project != h.key.Project {
			continue
		}
		notLive := slices.DeleteFunc(slices.Clone(u.Commits), func(named string) bool {
			return slices.ContainsFunc(history, func(sha string) bool { return strings.HasPrefix(sha, named) })
		})
		if len(notLive) > 0 {
			waiting = append(waiting, waitingUpdate{Update: u, NotLive: notLive})
			continue
		}
		if !dry {
			if err := h.srv.PublishUpdate(ctx, h.key.Product, u.ID, cmd.Bool("close-feedback")); err != nil {
				return fmt.Errorf("publishing %s: %w", shortOf(u.ID), err)
			}
		}
		published = append(published, u)
	}

	out := h.writer(cmd.Root().Writer)
	if cmd.Bool("json") {
		ids := make([]string, len(published))
		for i, u := range published {
			ids[i] = u.ID
		}
		writeJSON(out, map[string]any{"server": h.server, "project": h.key.Project, "live": live, "dryRun": dry, "published": ids, "waiting": waiting})
		return nil
	}
	did := "Published"
	if dry {
		did = "Would publish"
	}
	_, _ = fmt.Fprintf(out, "%s · live at %s\n\n", h.line(), live[:10])
	if len(published)+len(waiting) == 0 {
		_, _ = fmt.Fprintln(out, "No draft is marked to publish once it's live.")
	}
	for _, u := range published {
		_, _ = fmt.Fprintf(out, "%s  %s  %s\n", did, shortOf(u.ID), oneLine(clean(u.Title), 80))
	}
	for _, w := range waiting {
		_, _ = fmt.Fprintf(out, "Waiting  %s  %s, for %s\n", shortOf(w.ID), oneLine(clean(w.Title), 80), strings.Join(w.NotLive, ", "))
	}
	return nil
}

// updatesTakeBackCommand makes an update, or a release, a draft again.
// docqet:implements capability:publish-an-update capability:group-updates-into-a-release
func updatesTakeBackCommand() *cli.Command {
	return &cli.Command{
		Name:         "take-back",
		Usage:        "Make a published update a draft again, or a release with every update in it",
		ArgsUsage:    "<id>",
		Description:  "An agent does it only when the person it's working for says to.",
		ArgValidator: maxArgs(1),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			h, u, r, err := namedUpdate(ctx, cmd)
			if err != nil {
				return err
			}
			if r != nil {
				if err := h.srv.TakeBackRelease(ctx, h.key.Product, r.ID); err != nil {
					return err
				}
				return h.done(ctx, cmd, r.ID)
			}
			if err := h.srv.TakeBackUpdate(ctx, h.key.Product, u.ID); err != nil {
				return err
			}
			return h.done(ctx, cmd, u.ID)
		},
	}
}
