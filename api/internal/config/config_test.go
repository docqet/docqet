package config

import (
	"maps"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func load(t *testing.T, content string, env map[string]string) (Config, error) {
	t.Helper()
	path := filepath.Join(t.TempDir(), "config.yaml")
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
	return Load(path, func(name string) (string, bool) { v, ok := env[name]; return v, ok })
}

func TestSettingsTheFileGives(t *testing.T) {
	c, err := load(t, `
feature:
  feedback: {enabled: true}
  updates: {enabled: false}
  assistants: {enabled: true}
storage: {provider: s3}
cache: {memory-max-states: 200}
s3:
  bucket: ${BUCKET}
  endpoint: ${ENDPOINT:-}
  use-path-style: true
`, map[string]string{"BUCKET": "files"})
	if err != nil {
		t.Fatal(err)
	}
	want := map[string]string{
		"feature-feedback-enabled": "true", "feature-updates-enabled": "false", "feature-assistants-enabled": "true",
		"storage-provider": "s3", "cache-memory-max-states": "200", "s3-bucket": "files", "s3-use-path-style": "true",
	}
	if !maps.Equal(c.Flags, want) {
		t.Errorf("Flags = %v, want %v", c.Flags, want)
	}
}

// docqet:verifies rule:no-start-on-bad-configuration
func TestSettingsItCantUse(t *testing.T) {
	const app = "feedback: {apps: {desk: {project: hotel, sites: [https://desk.example.com], keys: [k], allow: %}}}"
	for name, content := range map[string]string{
		"a switch that's neither": "feature: {feedback: {enabled: maybe}}",
		"a setting it hasn't":     "storage: {bucket: files}",
		"a variable that's unset": "s3: {bucket: '${BUCKET}'}",
		"allowing nothing":        app[:len(app)-4] + "[]}}}",
		"allowing what isn't":     app[:len(app)-4] + "[everything]}}}",
		"collecting what isn't":   app[:len(app)-11] + "collect: [location]}}}",
	} {
		if _, err := load(t, content, nil); err == nil {
			t.Errorf("%s: it loaded, want an error", name)
		}
	}
}

func TestWhatAnAppIsAllowed(t *testing.T) {
	c, err := load(t, `
feedback:
  apps:
    both: {project: hotel, sites: [https://a.example.com], keys: [a]}
    updates: {project: hotel, sites: [https://b.example.com], keys: [b], allow: [updates]}
`, nil)
	if err != nil {
		t.Fatal(err)
	}
	if a := c.Feedback.Apps[0]; !a.SendsFeedback || !a.ShowsUpdates {
		t.Errorf("an app with no allow = %+v, want it to do both", a)
	}
	if a := c.Feedback.Apps[1]; a.SendsFeedback || !a.ShowsUpdates {
		t.Errorf("an app allowed updates = %+v, want only them", a)
	}
}

// docqet:verifies rule:only-chosen-details-kept
func TestWhatAnAppCollects(t *testing.T) {
	c, err := load(t, `
feedback:
  apps:
    all: {project: hotel, sites: [https://a.example.com], keys: [a], collect: [email, error-details]}
    none: {project: hotel, sites: [https://b.example.com], keys: [b]}
`, nil)
	if err != nil {
		t.Fatal(err)
	}
	if a := c.Feedback.Apps[0]; !a.KeepsEmails || !a.KeepsErrorDetails {
		t.Errorf("an app that collects both = %+v", a)
	}
	if a := c.Feedback.Apps[1]; a.KeepsEmails || a.KeepsErrorDetails {
		t.Errorf("an app that doesn't say = %+v, want it to collect neither", a)
	}
}

const madeUpSecret = "whsec_bWFkZS11cC1zZWNyZXQtMDEyMzQ1Njc4OWFi"

func TestWebhooks(t *testing.T) {
	c, err := load(t, `
webhooks:
  inbox:
    url: ${INBOX_URL}
    secrets: ["${SECRET}", "${OLD_SECRET:-}"]
    events: [feedback.received]
`, map[string]string{"INBOX_URL": "https://inbox.example.com/hook", "SECRET": madeUpSecret})
	if err != nil {
		t.Fatal(err)
	}
	if len(c.Webhooks) != 1 {
		t.Fatalf("Webhooks = %v, want one", c.Webhooks)
	}
	w := c.Webhooks[0]
	if w.ID != "inbox" || w.URL != "https://inbox.example.com/hook" || !slices.Equal(w.Secrets, []string{madeUpSecret}) || !slices.Equal(w.Events, []string{"feedback.received"}) {
		t.Errorf("Webhooks[0] = %v", w)
	}
	if len(w.Products) > 0 {
		t.Errorf("it's told only about %v, though the file doesn't say to", w.Products)
	}
	if w.Images {
		t.Error("it shows images, though the file doesn't say to")
	}
	if w.Format != "standard" {
		t.Errorf("its format is %q, want standard, since the file doesn't say", w.Format)
	}

	c, err = load(t, "webhooks: {chat: {url: 'https://discord.example.com/hook', format: discord, images: true, products: [hotel, '${SECOND}'], events: [feedback.received]}}", map[string]string{"SECOND": "spa"})
	if err != nil {
		t.Fatal(err)
	}
	if len(c.Webhooks) != 1 || c.Webhooks[0].Format != "discord" || !c.Webhooks[0].Images {
		t.Errorf("Webhooks = %v, want one for Discord that shows images", c.Webhooks)
	}
	if got := c.Webhooks[0].Products; !slices.Equal(got, []string{"hotel", "spa"}) {
		t.Errorf("it's told about %v, want hotel and spa", got)
	}
}

// docqet:verifies rule:no-start-on-bad-configuration
func TestWebhooksItCantUse(t *testing.T) {
	hook := func(id, url, secret, events string) string {
		return "  " + id + ": {url: '" + url + "', secrets: ['" + secret + "'], events: [" + events + "]}\n"
	}
	const url, event = "https://inbox.example.com/made-up-token", "feedback.received"
	for name, tt := range map[string]struct{ hooks, place string }{
		"an address that isn't one": {hook("inbox", "inbox.example.com/made-up-token", madeUpSecret, event), "webhooks.inbox.url"},
		"no secret":                 {hook("inbox", url, "", event), "webhooks.inbox.secrets"},
		"a secret too short":        {hook("inbox", url, "whsec_c2hvcnQ=", event), "webhooks.inbox.secrets, item 1"},
		"a secret with no prefix":   {hook("inbox", url, madeUpSecret[6:], event), "webhooks.inbox.secrets, item 1"},
		"no event":                  {hook("inbox", url, madeUpSecret, ""), "webhooks.inbox.events"},
		"an event there isn't":      {hook("inbox", url, madeUpSecret, "feedback.eaten"), "webhooks.inbox.events, item 1"},
		"a format there isn't":      {"  inbox: {url: '" + url + "', format: telegram, events: [" + event + "]}\n", "webhooks.inbox.format"},
		"a secret for Discord":      {"  inbox: {url: '" + url + "', format: discord, secrets: ['" + madeUpSecret + "'], events: [" + event + "]}\n", "webhooks.inbox.secrets"},
		"images, but for Discord":   {"  inbox: {url: '" + url + "', images: true, secrets: ['" + madeUpSecret + "'], events: [" + event + "]}\n", "webhooks.inbox.images"},
		"no product":                {"  inbox: {url: '" + url + "', format: discord, products: [], events: [" + event + "]}\n", "webhooks.inbox.products"},
		"products left blank":       {"  inbox:\n    url: '" + url + "'\n    format: discord\n    products:\n    events: [" + event + "]\n", "webhooks.inbox.products"},
		"products that aren't IDs":  {"  inbox: {url: '" + url + "', format: discord, products: [hotel, 'The Hotel'], events: [" + event + "]}\n", "webhooks.inbox.products, item 2"},
		"products not in a list":    {"  inbox: {url: '" + url + "', format: discord, products: hotel, events: [" + event + "]}\n", "webhooks.inbox.products"},
		"a secret two share":        {hook("inbox", url, madeUpSecret, event) + hook("other", url, madeUpSecret, event), "webhooks.other.secrets, item 1"},
	} {
		_, err := load(t, "webhooks:\n"+tt.hooks, nil)
		if err == nil {
			t.Errorf("%s: it loaded, want an error", name)
			continue
		}
		if !strings.Contains(err.Error(), tt.place) {
			t.Errorf("%s: %q doesn't point to %s", name, err, tt.place)
		}
		if strings.Contains(err.Error(), "made-up-token") || strings.Contains(err.Error(), madeUpSecret[6:]) {
			t.Errorf("%s: %q says a value", name, err)
		}
	}
}

// A mistake can put a secret where YAML, or the file, has something else.
// docqet:verifies rule:no-start-on-bad-configuration
func TestAMistakeDoesntSayASecret(t *testing.T) {
	for name, content := range map[string]string{
		"a value YAML takes for an alias":      "s3:\n  secret-access-key: *SuperSecret123",
		"no space before a value":              "s3: {secret-access-key:SuperSecret123}",
		"no colon before a value":              "s3: {secret-access-key SuperSecret123}",
		"a value under a name it hasn't":       "s3: {secret: SuperSecret123}",
		"a value with a tag":                   "s3:\n  secret-access-key: !!int SuperSecret123",
		"a value where a name goes":            "{[SuperSecret123]: a}",
		"a value where a section goes":         "s3: SuperSecret123",
		"a value, not a number":                "cache: {memory-max-states: SuperSecret123}",
		"a value, not a list, with a backtick": "trusted-proxies: 'Super`Secret123'",
	} {
		_, err := load(t, content, nil)
		if err == nil {
			t.Errorf("%s: it loaded, want an error", name)
		} else if strings.Contains(err.Error(), "Secret123") {
			t.Errorf("%s: %q says a value", name, err)
		}
	}
}
