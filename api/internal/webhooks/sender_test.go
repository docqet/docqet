package webhooks

import (
	"bytes"
	"context"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"io"
	"log/slog"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strings"
	"sync"
	"testing"
	"time"

	standardwebhooks "github.com/standard-webhooks/standard-webhooks/libraries/go"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/state"
)

var (
	newSecret = "whsec_" + base64.StdEncoding.EncodeToString([]byte("made-up-secret-new-0123456789"))
	oldSecret = "whsec_" + base64.StdEncoding.EncodeToString([]byte("made-up-secret-old-0123456789"))
)

type request struct {
	header http.Header
	body   []byte
}

// receiver answers with each of answers in turn, and then the last again,
// keeping what it's sent.
type receiver struct {
	*httptest.Server
	mu  sync.Mutex
	got []request
}

func newReceiver(t *testing.T, answers ...int) *receiver {
	t.Helper()
	rc := &receiver{}
	rc.Server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		rc.mu.Lock()
		defer rc.mu.Unlock()
		answer := answers[min(len(rc.got), len(answers)-1)]
		rc.got = append(rc.got, request{r.Header, body})
		w.Header().Set("Location", "/elsewhere")
		w.WriteHeader(answer)
	}))
	t.Cleanup(rc.Close)
	return rc
}

// sent sends feedback to a webhook at url, waits for it to be done with, and
// returns what was logged.
func sent(t *testing.T, url string, secrets []string, feedback ...repositories.Feedback) string {
	t.Helper()
	var logged bytes.Buffer
	hooks := []Webhook{{ID: "inbox", URL: url, Format: FormatStandard, Secrets: secrets, Events: []string{FeedbackReceived}}}
	s, err := newSender(slog.New(slog.NewTextHandler(&logged, nil)), "https://docqet.example.com/", nil, hooks, []time.Duration{time.Millisecond, time.Millisecond})
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range feedback {
		s.FeedbackReceived(f)
	}
	s.Close(t.Context())
	return logged.String()
}

func made() repositories.Feedback {
	return repositories.Feedback{
		ID: "f1", Project: state.ProjectKey{Product: "hotel", Project: "hotel-bookings"}, Type: "issue",
		Words: "The total is wrong", Page: "Check out", Address: "/checkout", User: "guest@example.com",
		Metadata: []repositories.Metadata{{Name: "Plan", Value: "made-up-plan"}},
		Docs:     []string{"capability:check-out"},
		Files:    []repositories.Object{{ID: "o1", Name: "total.png", ContentType: "image/png", Size: 3}},
		GivenAt:  time.Date(2026, 12, 29, 15, 4, 5, 0, time.UTC),
		Email:    "guest@example.com", CanBeEmailed: true, Error: &repositories.ErrorDetails{Message: "rate is undefined"},
	}
}

// docqet:verifies rule:emails-stay-in-docqet
func TestWhatAReceiverGets(t *testing.T) {
	rc := newReceiver(t, http.StatusNoContent)
	sent(t, rc.URL, []string{newSecret, oldSecret}, made())
	if len(rc.got) != 1 {
		t.Fatalf("it got %d requests, want 1", len(rc.got))
	}
	got := rc.got[0]
	for name, secret := range map[string]string{"new": newSecret, "old": oldSecret} {
		wh, err := standardwebhooks.NewWebhook(secret)
		if err != nil {
			t.Fatal(err)
		}
		if err := wh.Verify(got.body, got.header); err != nil {
			t.Errorf("the %s secret doesn't verify it: %v", name, err)
		}
	}
	const want = `{"type":"feedback.received","timestamp":"2026-12-29T15:04:05Z","data":{` +
		`"id":"f1","product":"hotel","project":"hotel-bookings","from":"user","type":"issue","summary":"","words":"The total is wrong",` +
		`"page":"Check out","address":"/checkout","docs":["capability:check-out"],"files":[{"objectId":"o1","name":"total.png",` +
		`"contentType":"image/png","size":3,"url":"https://docqet.example.com/api/v1/products/hotel/objects/o1/content"}]}}`
	if string(got.body) != want {
		t.Errorf("it got\n%s\nwant\n%s", got.body, want)
	}
}

func TestFeedbackWithNothingMoreToSay(t *testing.T) {
	body, err := json.Marshal(newFeedbackReceived(repositories.Feedback{FromTeam: true, Files: []repositories.Object{{ID: "o1"}}}, ""))
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`"from":"team"`, `"type":null`, `"docs":[]`} {
		if !strings.Contains(string(body), want) {
			t.Errorf("%s has no %s", body, want)
		}
	}
	if strings.Contains(string(body), `"url"`) {
		t.Errorf("%s has a link, with no address to link to", body)
	}
}

func TestWhatAnAnswerMeans(t *testing.T) {
	for name, tt := range map[string]struct {
		answers  []int
		requests int
		logged   string
	}{
		"taken":                  {[]int{http.StatusAccepted}, 1, "event sent"},
		"taken the second time":  {[]int{http.StatusBadGateway, http.StatusOK}, 2, "event sent"},
		"never taken":            {[]int{http.StatusInternalServerError}, 3, "event lost"},
		"redirects aren't taken": {[]int{http.StatusFound}, 3, "event lost"},
	} {
		t.Run(name, func(t *testing.T) {
			rc := newReceiver(t, tt.answers...)
			logged := sent(t, rc.URL, []string{newSecret}, made())
			if len(rc.got) != tt.requests {
				t.Errorf("it got %d requests, want %d", len(rc.got), tt.requests)
			}
			if !strings.Contains(logged, tt.logged) {
				t.Errorf("it logged %q, want %q in it", logged, tt.logged)
			}
			for _, r := range rc.got {
				if id := r.header.Get("webhook-id"); id == "" || id != rc.got[0].header.Get("webhook-id") {
					t.Errorf("an attempt's ID is %q, want the first's", id)
				}
			}
		})
	}
}

func TestAReceiverThatsGoneIsSentNothingMore(t *testing.T) {
	rc := newReceiver(t, http.StatusGone)
	sent(t, rc.URL, []string{newSecret}, made(), made())
	if len(rc.got) != 1 {
		t.Errorf("it got %d requests, want 1", len(rc.got))
	}
}

func TestLogsSayNothingSecret(t *testing.T) {
	rc := newReceiver(t, http.StatusOK)
	rc.Close() // nothing answers at its address now
	logged := sent(t, rc.URL+"/made-up-token", []string{newSecret}, made())
	if !strings.Contains(logged, "event lost") {
		t.Errorf("it logged %q, want the event lost", logged)
	}
	for _, secret := range []string{"made-up-token", newSecret, "The total is wrong", "guest@example.com"} {
		if strings.Contains(logged, secret) {
			t.Errorf("it logged %q, which has %q in it", logged, secret)
		}
	}
}

// Some tools have the secret in the host's name, and what's wrong underneath can
// name the host again.
func TestAFailureDoesntNameTheHost(t *testing.T) {
	const host = "made-up-token.example.com"
	at := &url.URL{Scheme: "https", Host: host + ":8443"}
	for _, wrong := range []error{
		&net.OpError{Op: "dial", Net: "tcp", Err: &net.DNSError{Err: "no such host", Name: strings.ToUpper(host), IsNotFound: true}},
		x509.HostnameError{Certificate: &x509.Certificate{DNSNames: []string{"other.example.com"}}, Host: host},
	} {
		err := withoutAddress(&url.Error{Op: "Post", URL: at.String(), Err: wrong}, at)
		if strings.Contains(strings.ToLower(err.Error()), "made-up-token") || !strings.Contains(err.Error(), "its host") {
			t.Errorf("it says %q, want why it failed without the host", err)
		}
	}
}

func TestAWebhookIsToldOnlyAboutItsProducts(t *testing.T) {
	spa := made()
	spa.ID, spa.Project = "f2", state.ProjectKey{Product: "spa", Project: "spa-bookings"}
	for name, tt := range map[string]struct {
		products []string
		want     []string
	}{
		"none named":  {nil, []string{"f1", "f2"}},
		"one":         {[]string{"spa"}, []string{"f2"}},
		"both":        {[]string{"hotel", "spa"}, []string{"f1", "f2"}},
		"a project's": {[]string{"spa-bookings"}, nil},
	} {
		t.Run(name, func(t *testing.T) {
			rc := newReceiver(t, http.StatusOK)
			s, err := NewSender(slog.New(slog.DiscardHandler), "", nil, []Webhook{{ID: "inbox", URL: rc.URL, Format: FormatStandard, Secrets: []string{newSecret}, Events: []string{FeedbackReceived}, Products: tt.products}})
			if err != nil {
				t.Fatal(err)
			}
			s.FeedbackReceived(made())
			s.FeedbackReceived(spa)
			s.Close(t.Context())
			var got []string
			for _, r := range rc.got {
				var e struct{ Data struct{ ID string } }
				if err := json.Unmarshal(r.body, &e); err != nil {
					t.Fatal(err)
				}
				got = append(got, e.Data.ID)
			}
			if !slices.Equal(got, tt.want) {
				t.Errorf("it was told of %v, want %v", got, tt.want)
			}
		})
	}
}

func TestStoppingGivesUpOnWhatsLeft(t *testing.T) {
	rc := newReceiver(t, http.StatusInternalServerError)
	var logged bytes.Buffer
	s, err := newSender(slog.New(slog.NewTextHandler(&logged, nil)), "", nil, []Webhook{{ID: "inbox", URL: rc.URL, Format: FormatStandard, Secrets: []string{newSecret}, Events: []string{FeedbackReceived}}}, []time.Duration{time.Hour})
	if err != nil {
		t.Fatal(err)
	}
	s.FeedbackReceived(made())
	s.FeedbackReceived(made())
	ctx, cancel := context.WithTimeout(t.Context(), 50*time.Millisecond)
	defer cancel()
	s.Close(ctx)
	s.FeedbackReceived(made())
	if n := strings.Count(logged.String(), "event lost"); n != 3 {
		t.Errorf("it logged %d events lost, want 3: %s", n, logged.String())
	}
}

func TestAReceiverIsLeftAloneAsLongAsItAsks(t *testing.T) {
	for name, tt := range map[string]struct {
		header   string
		requests int
		atLeast  time.Duration
	}{
		"a second":     {"1", 2, time.Second},
		"far too long": {"86400", 1, 0},
	} {
		t.Run(name, func(t *testing.T) {
			var at []time.Time
			rc := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				if at = append(at, time.Now()); len(at) == 1 {
					w.Header().Set("Retry-After", tt.header)
					w.WriteHeader(http.StatusTooManyRequests)
				}
			}))
			defer rc.Close()
			sent(t, rc.URL, []string{newSecret}, made())
			if len(at) != tt.requests {
				t.Fatalf("it got %d requests, want %d", len(at), tt.requests)
			}
			if waited := at[len(at)-1].Sub(at[0]); waited < tt.atLeast {
				t.Errorf("it was left alone for %s, want %s", waited, tt.atLeast)
			}
		})
	}
}
