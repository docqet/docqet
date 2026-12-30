package commands

import (
	"encoding/base64"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/docqet/docqet/api/internal/cache/noop"
	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/state"
	"github.com/docqet/docqet/api/internal/storage/memory"
	"github.com/docqet/docqet/api/internal/webhooks"
)

// docqet:verifies capability:send-events-to-other-tools
func TestNewFeedbackIsSentToWebhooks(t *testing.T) {
	c := database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")}
	db, err := database.Open(t.Context(), c)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(t.Context(), db, c.Provider); err != nil {
		t.Fatal(err)
	}

	got := make(chan string, 10)
	receiver := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		var e struct {
			Data struct{ From, Words string }
		}
		body, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(body, &e)
		got <- e.Data.From + ": " + e.Data.Words
	}))
	defer receiver.Close()
	logger := slog.New(slog.DiscardHandler)
	hooks, err := webhookSender(t.Context(), logger, "", nil, []webhooks.Webhook{{
		ID: "inbox", URL: receiver.URL, Format: webhooks.FormatStandard, Events: []string{webhooks.FeedbackReceived},
		Secrets: []string{"whsec_" + base64.StdEncoding.EncodeToString([]byte("made-up-secret-0123456789"))},
	}}, true)
	if err != nil {
		t.Fatal(err)
	}
	settings := config.Config{Feedback: config.Feedback{
		PerAddress: config.AddressLimits{Burst: 10, PerMinute: 10, DataPerHour: 1 << 20},
		Apps:       []config.App{{ID: "desk", Project: state.ProjectKey{Product: "hotel", Project: "hotel-bookings"}, Sites: []string{"https://desk.example.com"}, Keys: []string{"desk-key"}, SendsFeedback: true}},
	}}
	h, err := router(logger, "dev", db, c.Provider, noop.NewProvider(), memory.NewProvider(), nil, hooks, settings, features{feedback: true})
	if err != nil {
		t.Fatal(err)
	}
	call := func(want int, method, target, contentType, body string) {
		t.Helper()
		r := httptest.NewRequestWithContext(t.Context(), method, "/api/v1/products/hotel"+target, strings.NewReader(body))
		r.Header.Set("Content-Type", contentType)
		r.Header.Set("Origin", "https://desk.example.com")
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, r)
		if rec.Code != want {
			t.Fatalf("%s %s = %d, want %d: %s", method, target, rec.Code, want, rec.Body)
		}
	}

	example, err := os.ReadFile("../../../examples/hotel-bookings/.docqet/state.json")
	if err != nil {
		t.Fatal(err)
	}
	call(http.StatusCreated, http.MethodPut, "/projects/hotel-bookings/commits/"+strings.Repeat("a", 40), "application/json",
		`{"parents": [], "committedAt": "2026-12-01T00:00:00Z", "state": `+string(example)+`}`)
	give := func(want int, feedback string) {
		t.Helper()
		call(want, http.MethodPost, "/projects/hotel-bookings/feedback?key=desk-key", "multipart/form-data; boundary=b",
			"--b\r\nContent-Disposition: form-data; name=\"feedback\"\r\n\r\n"+feedback+"\r\n--b--\r\n")
	}
	give(http.StatusCreated, `{"words": "from the app"}`)
	give(http.StatusBadRequest, `{"words": ""}`)
	call(http.StatusCreated, http.MethodPost, "/feedback", "application/json", `{"project": "hotel-bookings", "from": "user", "words": "passed on"}`)
	call(http.StatusCreated, http.MethodPost, "/feedback", "application/json", `{"project": "hotel-bookings", "from": "team", "words": "our own"}`)
	hooks.Close(t.Context())
	close(got)

	if want, sent := []string{"user: from the app", "user: passed on", "team: our own"}, slices.Collect(func(yield func(string) bool) {
		for s := range got {
			if !yield(s) {
				return
			}
		}
	}); !slices.Equal(sent, want) {
		t.Errorf("the receiver got %v, want %v", sent, want)
	}
}
