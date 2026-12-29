package commands

import (
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/state"
)

// docqet:verifies rule:only-published-updates-show rule:only-updates-reach-users
func TestAppsReadOnlyWhatsPublished(t *testing.T) {
	c := database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")}
	db, err := database.Open(t.Context(), c)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(t.Context(), db, c.Provider); err != nil {
		t.Fatal(err)
	}
	settings := config.Config{Feedback: config.Feedback{Apps: []config.App{
		{ID: "desk", Project: state.ProjectKey{Product: "hotel", Project: "hotel-bookings"}, Sites: []string{"https://desk.example.com"}, Keys: []string{"desk-key"}, ShowsUpdates: true},
		{ID: "bills", Project: state.ProjectKey{Product: "hotel", Project: "hotel-billing"}, Sites: []string{"https://bills.example.com"}, Keys: []string{"bills-key"}, ShowsUpdates: true},
		{ID: "kiosk", Project: state.ProjectKey{Product: "hotel", Project: "hotel-bookings"}, Sites: []string{"https://kiosk.example.com"}, Keys: []string{"kiosk-key"}, SendsFeedback: true},
	}}}
	h, err := router(slog.New(slog.DiscardHandler), "dev", db, c.Provider, nil, settings, true, true)
	if err != nil {
		t.Fatal(err)
	}
	call := func(want int, method, target, contentType, body string) string {
		t.Helper()
		r := httptest.NewRequestWithContext(t.Context(), method, "/api/v1/products/hotel"+target, strings.NewReader(body))
		r.Header.Set("Content-Type", contentType)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, r)
		if rec.Code != want {
			t.Fatalf("%s %s = %d, want %d: %s", method, target, rec.Code, want, rec.Body)
		}
		return rec.Body.String()
	}
	team := func(want int, method, target, body string) string {
		t.Helper()
		return call(want, method, target, "application/json", body)
	}
	idOf := func(body string) string {
		t.Helper()
		var got struct {
			ID string `json:"id"`
		}
		if err := json.Unmarshal([]byte(body), &got); err != nil || got.ID == "" {
			t.Fatalf("no ID in %s", body)
		}
		return got.ID
	}
	app := func() string {
		t.Helper()
		return call(http.StatusOK, http.MethodGet, "/projects/hotel-bookings/updates?key=desk-key", "", "")
	}
	sees := func(when string, yes bool, text string) {
		t.Helper()
		if got := app(); strings.Contains(got, text) != yes {
			t.Errorf("%s, the app seeing %q = %t, want %t: %s", when, text, !yes, yes, got)
		}
	}

	example, err := os.ReadFile("../../../examples/hotel-bookings/.docqet/state.json")
	if err != nil {
		t.Fatal(err)
	}
	team(http.StatusCreated, http.MethodPut, "/projects/hotel-bookings/commits/"+strings.Repeat("a", 40),
		`{"parents":[],"committedAt":"2026-12-01T09:00:00Z","state":`+string(example)+`}`)

	draft := `{"project":"hotel-bookings","kind":"new","title":"Split a bill","docs":["capability:check-out"],"commits":["4f2c9e1"]}`
	split := idOf(team(http.StatusCreated, http.MethodPost, "/updates", draft))
	const png = "\x89PNG\x0D\x0A\x1A\x0A"
	call(http.StatusCreated, http.MethodPost, "/updates/"+split+"/files?name=secret-name.png&description=A+bill", "application/octet-stream", png)
	call(http.StatusBadRequest, http.MethodPost, "/updates/"+split+"/files?name=a.pdf&description=A+bill", "application/octet-stream", "%PDF-1.7")
	var kept struct {
		Items []struct{ ID string } `json:"files"`
	}
	if err := json.Unmarshal([]byte(team(http.StatusOK, http.MethodPatch, "/updates/"+split, `{}`)), &kept); err != nil || len(kept.Items) != 1 {
		t.Fatalf("files = %v, want one, and the PDF refused", kept.Items)
	}
	file := "/projects/hotel-bookings/updates/" + split + "/files/" + kept.Items[0].ID + "?key=desk-key"

	sees("as a draft", false, "Split a bill")
	call(http.StatusNotFound, http.MethodGet, file, "", "")

	team(http.StatusOK, http.MethodPost, "/updates/"+split+"/publish", `{}`)
	sees("published", true, "Split a bill")
	call(http.StatusOK, http.MethodGet, file, "", "")
	call(http.StatusForbidden, http.MethodGet, "/projects/hotel-bookings/updates?key=kiosk-key", "", "")
	for _, private := range []string{"check-out", "4f2c9e1", "secret-name", "draftedBy", "answers", "hotel-bookings"} {
		sees("published", false, private)
	}
	call(http.StatusForbidden, http.MethodGet, "/projects/hotel-bookings/updates?key=bills-key", "", "")
	if got := call(http.StatusOK, http.MethodGet, "/projects/hotel-billing/updates?key=bills-key", "", ""); strings.Contains(got, "Split a bill") {
		t.Errorf("another project's app sees it: %s", got)
	}

	// It joins a release later, and nothing says so until the release is out.
	winter := idOf(team(http.StatusCreated, http.MethodPost, "/releases", `{"project":"hotel-bookings","name":"Winter release"}`))
	team(http.StatusBadRequest, http.MethodPost, "/releases/"+winter+"/publish", `{}`)
	team(http.StatusOK, http.MethodPatch, "/updates/"+split, `{"release":"`+winter+`"}`)
	idOf(team(http.StatusCreated, http.MethodPost, "/updates", `{"project":"hotel-bookings","kind":"fixed","title":"Bills print again","release":"`+winter+`"}`))
	sees("in a draft release", true, "Split a bill")
	sees("in a draft release", false, winter)
	sees("in a draft release", false, "Bills print again")

	team(http.StatusOK, http.MethodPost, "/releases/"+winter+"/publish", `{}`)
	sees("once the release is out", true, "Winter release")
	sees("once the release is out", true, "Bills print again")
	if n := strings.Count(app(), "Split a bill"); n != 1 {
		t.Errorf("the app is given the update %d times, want once", n)
	}

	team(http.StatusOK, http.MethodPost, "/releases/"+winter+"/take-back", `{}`)
	sees("once it's taken back", false, "Winter release")
	sees("once it's taken back", false, "Split a bill")
	call(http.StatusNotFound, http.MethodGet, file, "", "")
}
