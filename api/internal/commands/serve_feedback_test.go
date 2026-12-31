package commands

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
	"github.com/docqet/docqet/api/internal/config"
)

// given is a piece of feedback, as the team's API answers with it.
type given struct {
	ID, Words, Summary, User string
	Type                     *string
	Docs                     []string
	Closed                   bool
	Email                    *string
	CanBeEmailed             bool
	Group                    *struct{ ID string }
	Files                    []struct{ ObjectID string }
	Error                    *struct {
		Message, Stack, Browser string
		Messages                []struct{ Level, Text string }
	}
}

// send has the app with key send feedback, with a picture when there is one.
func (a *assistants) send(key, feedback, picture string) *httptest.ResponseRecorder {
	a.t.Helper()
	var body bytes.Buffer
	form := multipart.NewWriter(&body)
	_ = form.WriteField("feedback", feedback)
	if picture != "" {
		file, _ := form.CreateFormFile("files", "screen.png")
		_, _ = file.Write([]byte(picture))
	}
	_ = form.Close()
	r := httptest.NewRequestWithContext(a.t.Context(), http.MethodPost, "/api/v1/products/hotel/projects/hotel-bookings/feedback?key="+key, &body)
	r.Header.Set("Content-Type", form.FormDataContentType())
	r.Header.Set("Origin", "https://desk.example.com")
	rec := httptest.NewRecorder()
	a.handler.ServeHTTP(rec, r)
	return rec
}

// team calls the team's API, signed in as Ada: in the UI, or, with inUI false,
// with her token, as the command line does.
func (a *assistants) team(inUI bool, want int, method, target, body string) []byte {
	a.t.Helper()
	r := httptest.NewRequestWithContext(a.t.Context(), method, "/api/v1/products/hotel"+target, strings.NewReader(body))
	r.Header.Set("Content-Type", "application/json")
	token := a.provider.Token(map[string]any{"sub": "ada", "aud": oidctest.ClientID})
	if inUI {
		r.Header.Set("Sec-Fetch-Site", "same-origin")
		r.AddCookie(&http.Cookie{Name: "docqet_id", Value: token})
	} else {
		r.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	a.handler.ServeHTTP(rec, r)
	if rec.Code != want {
		a.t.Fatalf("%s %s = %d, want %d: %s", method, target, rec.Code, want, rec.Body)
	}
	return rec.Body.Bytes()
}

// feedback is all of it, newest first, as the team reads it.
func (a *assistants) feedback(inUI bool) []given {
	a.t.Helper()
	var all []given
	if err := json.Unmarshal(a.team(inUI, http.StatusOK, http.MethodGet, "/feedback", ""), &all); err != nil {
		a.t.Fatal(err)
	}
	return all
}

const crash = `{"type": "issue", "words": "I pressed Pay", "email": "guest@example.com", "canBeEmailed": true,
	"error": {"message": "rate is undefined", "stack": "at total (bill.js:4)", "browser": "Firefox 140", "messages": [{"level": "warn", "text": "The rate was slow"}]}}`

// A piece goes all the way: a user gives it, the team reads, sorts, groups and
// closes it, and then deletes it, which leaves nothing of it.
// docqet:verifies capability:give-feedback capability:view-feedback capability:categorize-feedback capability:relate-feedback-to-docs
// docqet:verifies capability:group-matching-feedback capability:close-feedback capability:delete-feedback
func TestFeedbackFromGivenToDeleted(t *testing.T) {
	a := newAssistants(t, features{feedback: true})
	const png = "\x89PNG\x0D\x0A\x1A\x0A"
	if rec := a.send("k", crash, png); rec.Code != http.StatusCreated || rec.Body.Len() > 0 {
		t.Fatalf("giving it = %d: %s, want it kept, and nothing said back", rec.Code, rec.Body)
	}
	if rec := a.send("k", `{"words": "Paying fails"}`, ""); rec.Code != http.StatusCreated {
		t.Fatalf("giving another = %d: %s", rec.Code, rec.Body)
	}
	all := a.feedback(true)
	if len(all) != 2 {
		t.Fatalf("there are %d pieces, want 2", len(all))
	}
	other, f := all[0], all[1]
	if f.Words != "I pressed Pay" || f.Email == nil || *f.Email != "guest@example.com" || !f.CanBeEmailed || len(f.Files) != 1 {
		t.Errorf("the team reads %+v", f)
	}
	if e := f.Error; e == nil || e.Message != "rate is undefined" || e.Stack != "at total (bill.js:4)" || e.Browser != "Firefox 140" || len(e.Messages) != 1 || e.Messages[0].Text != "The rate was slow" {
		t.Errorf("the team reads the error as %+v", f.Error)
	}

	a.team(true, http.StatusOK, http.MethodPatch, "/feedback/"+f.ID, `{"type": "question", "summary": "Paying", "docs": ["capability:check-out"], "closed": true}`)
	a.team(true, http.StatusCreated, http.MethodPost, "/feedback-groups", `{"name": "Paying", "feedback": ["`+f.ID+`", "`+other.ID+`"]}`)
	f = a.feedback(true)[1]
	if *f.Type != "question" || f.Summary != "Paying" || len(f.Docs) != 1 || !f.Closed || f.Group == nil {
		t.Errorf("sorted, it's %+v", f)
	}

	file := "/objects/" + f.Files[0].ObjectID
	a.team(true, http.StatusOK, http.MethodGet, file+"/content", "")
	a.team(true, http.StatusNoContent, http.MethodDelete, "/feedback/"+f.ID, "")
	a.team(true, http.StatusNotFound, http.MethodGet, file, "")
	a.team(true, http.StatusNotFound, http.MethodGet, file+"/content", "")
	a.team(true, http.StatusNotFound, http.MethodDelete, "/feedback/"+f.ID, "")
	if left := a.feedback(true); len(left) != 1 || left[0].ID != other.ID || left[0].Group != nil {
		t.Errorf("what's left is %+v, want the other, in no group", left)
	}
}

// docqet:verifies rule:emails-stay-in-docqet
func TestAnAddressIsOnlyForPeopleInTheUI(t *testing.T) {
	a := newAssistants(t, features{feedback: true, assistants: true})
	if rec := a.send("k", crash, ""); rec.Code != http.StatusCreated {
		t.Fatalf("giving it = %d: %s", rec.Code, rec.Body)
	}
	const address = "guest@example.com"
	id := a.feedback(true)[0].ID
	assistant, _ := a.use(a.connect(auth.AccessLook), "list_feedback", map[string]any{"product": "hotel"})
	req, err := http.NewRequestWithContext(t.Context(), http.MethodGet, a.server.URL+"/api/v1/products/hotel/feedback", nil)
	if err != nil {
		t.Fatal(err)
	}
	req.AddCookie(&http.Cookie{Name: "docqet_id", Value: a.token(auth.AccessLook)})
	res, err := a.server.Client().Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = res.Body.Close() }()
	asCookie, err := io.ReadAll(res.Body)
	if err != nil {
		t.Fatal(err)
	}
	for who, got := range map[string]string{
		"a tool, with its token as the UI's cookie": string(asCookie),
		"the command line, listing it":              string(a.team(false, http.StatusOK, http.MethodGet, "/feedback", "")),
		"the command line, sorting it":              string(a.team(false, http.StatusOK, http.MethodPatch, "/feedback/"+id, `{"summary": "Paying"}`)),
		"an assistant":                              assistant,
	} {
		if strings.Contains(got, address) {
			t.Errorf("%s is told the address: %s", who, got)
		}
		if !strings.Contains(got, `"canBeEmailed":true`) || !strings.Contains(got, "rate is undefined") {
			t.Errorf("%s isn't told they can be emailed, or what broke: %s", who, got)
		}
	}
}

// docqet:verifies rule:only-chosen-details-kept capability:choose-what-feedback-captures
func TestOnlyWhatAnAppCollectsIsKept(t *testing.T) {
	a := newAssistants(t, features{feedback: true})
	if rec := a.send("kiosk-key", crash, ""); rec.Code != http.StatusCreated {
		t.Fatalf("giving it = %d: %s", rec.Code, rec.Body)
	}
	if f := a.feedback(true)[0]; f.Words != "I pressed Pay" || f.Email != nil || f.CanBeEmailed || f.Error != nil {
		t.Errorf("from an app that collects neither, it's %+v, want only the words", f)
	}
}

// docqet:verifies capability:give-feedback
func TestAnErrorCanGoAlone(t *testing.T) {
	a := newAssistants(t, features{feedback: true})
	const alone = `{"type": "issue", "error": {"message": "rate is undefined"}}`
	if rec := a.send("k", alone, ""); rec.Code != http.StatusCreated {
		t.Errorf("an error with no words = %d: %s", rec.Code, rec.Body)
	}
	if rec := a.send("kiosk-key", alone, ""); rec.Code != http.StatusBadRequest {
		t.Errorf("one from an app that doesn't collect them = %d, want it refused, since nothing's left of it", rec.Code)
	}
}

func TestFeedbackThatCantBeKept(t *testing.T) {
	a := newAssistants(t, features{feedback: true})
	long := func(n int) string { return strings.Repeat("a", n) }
	for name, feedback := range map[string]string{
		"an email that isn't one":        `{"words": "a", "email": "guest"}`,
		"an email with a name":           `{"words": "a", "email": "Guest <guest@example.com>"}`,
		"two emails":                     `{"words": "a", "email": "a@example.com, b@example.com"}`,
		"an email over the longest":      `{"words": "a", "email": "` + long(250) + `@example.com"}`,
		"an error that's too long":       `{"words": "a", "error": {"message": "` + long(1_001) + `"}}`,
		"a stack that's too long":        `{"words": "a", "error": {"stack": "` + long(10_001) + `"}}`,
		"a message that's too long":      `{"words": "a", "error": {"messages": [{"level": "warn", "text": "` + long(1_001) + `"}]}}`,
		"a message of an unknown level":  `{"words": "a", "error": {"messages": [{"level": "loud", "text": "a"}]}}`,
		"more messages than it can have": `{"words": "a", "error": {"messages": [` + strings.Repeat(`{"level": "warn"},`, 20) + `{"level": "warn"}]}}`,
	} {
		if rec := a.send("k", feedback, ""); rec.Code != http.StatusBadRequest {
			t.Errorf("%s = %d: %s, want it refused", name, rec.Code, rec.Body)
		}
	}
}

// docqet:verifies rule:emails-and-errors-need-sign-in rule:no-start-on-bad-configuration
func TestCollectingNeedsSignIn(t *testing.T) {
	for _, app := range []config.App{{ID: "desk", KeepsEmails: true}, {ID: "desk", KeepsErrorDetails: true}} {
		if err := (config.Feedback{Apps: []config.App{app}}).CheckCollected(false); err == nil || !strings.Contains(err.Error(), "feedback.apps.desk.collect") {
			t.Errorf("collecting with no sign-in = %v, want it refused, saying where", err)
		}
		if err := (config.Feedback{Apps: []config.App{app}}).CheckCollected(true); err != nil {
			t.Errorf("collecting with sign-in = %v", err)
		}
	}

	t.Setenv("OIDC_ISSUER", "")
	t.Setenv("OIDC_ALLOW", "")
	t.Setenv("DATABASE_PATH", filepath.Join(t.TempDir(), "docqet.db"))
	file := filepath.Join(t.TempDir(), "config.yaml")
	const collects = "feedback: {apps: {desk: {project: hotel, sites: ['https://desk.example.com'], keys: [k], collect: [email]}}}"
	if err := os.WriteFile(file, []byte(collects), 0o600); err != nil {
		t.Fatal(err)
	}
	root := &cli.Command{Name: "docqet", Commands: []*cli.Command{ServeCommand()}}
	if err := root.Run(t.Context(), []string{"docqet", "serve", "--config", file}); err == nil || !strings.Contains(err.Error(), "OIDC_ISSUER") {
		t.Errorf("serving it with no sign-in = %v, want it refused, saying what to set", err)
	}
}
