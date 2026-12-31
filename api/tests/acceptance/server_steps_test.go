//go:build acceptance

package acceptance

import (
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/cucumber/godog"

	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
)

// server is one scenario's server: the configuration file it's given, what
// starting on it came to, and what became of the feedback it was sent.
type server struct {
	dir  string
	file string

	// signIn is whether the team signs in to it.
	signIn   bool
	started  config.Config
	startErr error

	apps    []config.App
	from    string
	sentErr error
}

func (s *server) steps(sc *godog.ScenarioContext, dir string) {
	s.dir = dir
	sc.Step(`^the app "([^"]*)" is let in with the key "([^"]*)", for the project "([^"]*)", on "([^"]*)"$`, s.letIn)
	sc.Step(`^the app "([^"]*)" has the key "([^"]*)" too$`, s.addKey)
	sc.Step(`^the app "([^"]*)" has been cut off$`, s.cutOff)
	sc.Step(`^feedback about "([^"]*)" is sent with the key "([^"]*)" from "([^"]*)"$`, s.send)
	sc.Step(`^it's taken, as feedback from "([^"]*)"$`, s.taken)
	sc.Step(`^it's refused$`, s.refused)

	sc.Step(`^a configuration file that lets in "([^"]*)" and "([^"]*)"$`, func(a, b string) error {
		return s.write("feedback:\n  apps:\n" + app(a, "key-a") + app(b, "key-b"))
	})
	sc.Step(`^a configuration file that lets in "([^"]*)" for a project nothing has been applied for$`, func(id string) error {
		return s.write("feedback:\n  apps:\n" + app(id, "key-a"))
	})
	sc.Step(`^a configuration file where two apps have the same key, "([^"]*)"$`, func(key string) error {
		return s.write("feedback:\n  apps:\n" + app("front-desk", key) + app("kiosk", key))
	})
	sc.Step(`^a configuration file where ([^"]*)$`, s.mistake)
	sc.Step(`^a configuration file that isn't there$`, func() { s.file = filepath.Join(s.dir, "config.yaml") })
	sc.Step(`^a configuration file that lets "([^"]*)" collect ([^"]*)$`, s.collects)
	sc.Step(`^the team signs in$`, func() { s.signIn = true })
	sc.Step(`^the team doesn't sign in$`, func() { s.signIn = false })
	sc.Step(`^the server starts$`, s.start)
	sc.Step(`^it lets in "([^"]*)" and "([^"]*)"$`, func(a, b string) error { return s.letsIn(a, b) })
	sc.Step(`^it lets in "([^"]*)"$`, func(a string) error { return s.letsIn(a) })
	sc.Step(`^it refuses, pointing to "([^"]*)"$`, s.refusesAt)
	sc.Step(`^it refuses, without saying "([^"]*)"$`, s.refusesWithout)
}

// hotel is one of the hotel's projects.
func hotel(project string) state.ProjectKey {
	return state.ProjectKey{Product: "hotel", Project: project}
}

func (s *server) letIn(id, key, project, site string) {
	s.apps = append(s.apps, config.App{ID: id, Project: hotel(project), Sites: []string{site}, Keys: []string{key}, SendsFeedback: true})
}

func (s *server) addKey(id, key string) error {
	for i := range s.apps {
		if s.apps[i].ID == id {
			s.apps[i].Keys = append(s.apps[i].Keys, key)
			return nil
		}
	}
	return fmt.Errorf("%q isn't let in", id)
}

func (s *server) cutOff(id string) {
	s.apps = slices.DeleteFunc(s.apps, func(a config.App) bool { return a.ID == id })
}

func (s *server) send(project, key, site string) {
	var from config.App
	from, s.sentErr = services.NewFeedbackApps(config.Feedback{Apps: s.apps}).LetIn(key, site, hotel(project))
	s.from = from.ID
}

func (s *server) taken(id string) error {
	if s.sentErr != nil || s.from != id {
		return fmt.Errorf("it's from %q, with the error %w, want it taken from %q", s.from, s.sentErr, id)
	}
	return nil
}

func (s *server) refused() error {
	if !errors.Is(s.sentErr, services.ErrAppNotLetIn) {
		return fmt.Errorf("it got the error %w, want it refused", s.sentErr)
	}
	return nil
}

// app is an app's entry in the file, with one key.
func app(id, key string) string {
	return "    " + id + ":\n      project: hotel-bookings\n      sites: [https://desk.example.com]\n      keys: [" + key + "]\n"
}

func (s *server) write(text string) error {
	s.file = filepath.Join(s.dir, "config.yaml")
	return os.WriteFile(s.file, []byte(text), 0o600)
}

// mistakes are files with one thing wrong, by what it is.
var mistakes = map[string]string{
	"a setting's name is misspelled": "feedback:\n  limits:\n    per-address:\n      brust: 10\n",
	"an app has no key":              "feedback:\n  apps:\n" + app("front-desk", ""),
	"an app has no site":             "feedback:\n  apps:\n" + strings.Replace(app("front-desk", "key-a"), "https://desk.example.com", "", 1),
	"a variable it names isn't set":  "feedback:\n  apps:\n" + app("front-desk", `"${FRONT_DESK_KEY}"`),
	"two apps have the same ID":      "feedback:\n  apps:\n" + app("front-desk", "key-a") + app("front-desk", "key-b"),
	"two apps have the same key":     "feedback:\n  apps:\n" + app("front-desk", "key-a") + app("kiosk", "key-a"),
	"a limit isn't a number":         "feedback:\n  limits:\n    per-address:\n      burst: lots\n",
	"it isn't YAML":                  "feedback: [\n",
}

func (s *server) mistake(what string) error {
	text, ok := mistakes[what]
	if !ok {
		return fmt.Errorf("there's no file where %s", what)
	}
	return s.write(text)
}

// collected are what an app can be set up to collect, as its file says it.
var collected = map[string]string{
	"emails":                     "[email]",
	"errors' details":            "[error-details]",
	"emails and errors' details": "[email, error-details]",
}

func (s *server) collects(id, what string) error {
	collect, ok := collected[what]
	if !ok {
		return fmt.Errorf("an app can't collect %s", what)
	}
	return s.write("feedback:\n  apps:\n" + app(id, "key-a") + "      collect: " + collect + "\n")
}

// start reads the configuration as a server does before anything else, with
// none of the variables a file names set, then checks it as the server does
// against whether the team signs in.
func (s *server) start() {
	s.started, s.startErr = config.Load(s.file, func(string) (string, bool) { return "", false })
	if s.startErr == nil {
		s.startErr = s.started.Feedback.CheckCollected(s.signIn)
	}
}

func (s *server) letsIn(want ...string) error {
	if s.startErr != nil {
		return fmt.Errorf("it didn't start: %w", s.startErr)
	}
	var got []string
	for _, a := range s.started.Feedback.Apps {
		got = append(got, a.ID)
	}
	if !slices.Equal(got, want) {
		return fmt.Errorf("it lets in %v, want %v", got, want)
	}
	return nil
}

func (s *server) refusesAt(place string) error {
	if s.startErr == nil {
		return errors.New("it started")
	}
	// The file's own path is in every error, so it's only a place when the
	// file itself is what's wrong.
	said := strings.ReplaceAll(s.startErr.Error(), "file "+s.file, "")
	if !strings.Contains(said, place) {
		return fmt.Errorf("it said %q, which doesn't point to %q", said, place)
	}
	return nil
}

func (s *server) refusesWithout(value string) error {
	if s.startErr == nil {
		return errors.New("it started")
	}
	if strings.Contains(s.startErr.Error(), value) {
		return fmt.Errorf("it said %q, which has %q in it", s.startErr, value)
	}
	return nil
}
