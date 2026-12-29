package config

import (
	"maps"
	"os"
	"path/filepath"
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
		"storage-provider": "s3", "s3-bucket": "files", "s3-use-path-style": "true",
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
