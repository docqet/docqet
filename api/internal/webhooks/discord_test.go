package webhooks

import (
	"bytes"
	"encoding/json"
	"io"
	"log/slog"
	"mime"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"
	"unicode/utf16"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/state"
	"github.com/docqet/docqet/api/internal/storage/memory"
)

func TestADiscordMessage(t *testing.T) {
	f := made()
	f.Summary = "Wrong total"
	got, err := json.MarshalIndent(newDiscordFeedback(newFeedbackReceived(f, "https://docqet.example.com"), f.GivenAt, "https://docqet.example.com"), "", "  ")
	if err != nil {
		t.Fatal(err)
	}
	const want = `{
  "embeds": [
    {
      "author": {
        "name": "👎 Issue · Check out",
        "url": "https://docqet.example.com/feedback/f1?product=hotel"
      },
      "title": "Wrong total",
      "url": "https://docqet.example.com/feedback/f1?product=hotel",
      "description": "The total is wrong\n\n[Open in Docqet](https://docqet.example.com/feedback/f1?product=hotel) · 1 file",
      "color": 14427686,
      "footer": {
        "text": "hotel-bookings · From a user · About Check out"
      },
      "timestamp": "2026-12-29T15:04:05Z"
    }
  ],
  "allowed_mentions": {
    "parse": []
  }
}`
	if string(got) != want {
		t.Errorf("got\n%s\nwant\n%s", got, want)
	}
}

func TestWhatUsersWriteIsOnlyTextInDiscord(t *testing.T) {
	for text, want := range map[string]string{
		"@everyone":                   `\@everyone`,
		"[free](https://bad.example)": `\[free\]\(https\://bad.example\)`,
		"<@123> **now**":              `\<\@123\> \*\*now\*\*`,
		`\*`:                          `\\\*`,
	} {
		if got := plain(text, 100); got != want {
			t.Errorf("plain(%q) = %q, want %q", text, got, want)
		}
	}
	if got, want := plain("**too long**", 5), `\*\*to…`; got != want {
		t.Errorf("cut to 5 characters, it's %q, want %q", got, want)
	}
}

// The longest feedback there can be, in characters that count twice and in
// ones that are escaped.
func TestADiscordMessageAlwaysFits(t *testing.T) {
	for _, c := range []string{"🏨", "*"} {
		f := repositories.Feedback{
			ID: "f1", Project: state.ProjectKey{Product: "hotel", Project: strings.Repeat("p", 500)}, Type: "question",
			Words: strings.Repeat(c, 10_000), Summary: strings.Repeat(c, 120), Page: strings.Repeat(c, 500),
		}
		for range 20 {
			f.Docs = append(f.Docs, "capability:"+strings.Repeat("d", 200))
		}
		e := newDiscordFeedback(newFeedbackReceived(f, "https://docqet.example.com"), time.Now(), "https://docqet.example.com").Embeds[0]
		for name, part := range map[string]struct {
			text  string
			limit int
		}{
			"author": {e.Author.Name, 256}, "title": {e.Title, 256}, "description": {e.Description, 4096}, "footer": {e.Footer.Text, 2048},
			"all of it": {e.Author.Name + e.Title + e.Description + e.Footer.Text, 6000},
		} {
			if n := len(utf16.Encode([]rune(part.text))); n > part.limit {
				t.Errorf("%s: its %s is %d long, over %d", c, name, n, part.limit)
			}
		}
	}
}

func TestAnImageInDiscord(t *testing.T) {
	const pixels = "made-up pixels"
	shown := made()
	shown.Files = []repositories.Object{
		{ID: "o1", Name: "bill.pdf", ContentType: "application/octet-stream", ExternalReferenceID: "bill"},
		{ID: "o2", Name: "Guest Name.png", ContentType: "image/png", ExternalReferenceID: "shot"},
	}
	gone := made()
	gone.Files = []repositories.Object{{ID: "o3", ContentType: "image/png", ExternalReferenceID: "deleted"}}
	files := memory.NewProvider()
	if err := files.Put(t.Context(), "shot", strings.NewReader(pixels), int64(len(pixels)), "image/png"); err != nil {
		t.Fatal(err)
	}

	for name, tt := range map[string]struct {
		feedback repositories.Feedback
		images   bool
		answers  []int
		// want is whether each request has the image.
		want []bool
	}{
		"left out":                {shown, false, []int{200}, []bool{false}},
		"on":                      {shown, true, []int{200}, []bool{true}},
		"refused":                 {shown, true, []int{413, 200}, []bool{true, false}},
		"asked to wait":           {shown, true, []int{429, 200}, []bool{true, true}},
		"on, but the file's gone": {gone, true, []int{200}, []bool{false}},
	} {
		t.Run(name, func(t *testing.T) {
			rc := newReceiver(t, tt.answers...)
			hooks := []Webhook{{ID: "chat", URL: rc.URL, Format: FormatDiscord, Images: tt.images, Events: []string{FeedbackReceived}}}
			s, err := newSender(slog.New(slog.DiscardHandler), "", files, hooks, []time.Duration{time.Millisecond})
			if err != nil {
				t.Fatal(err)
			}
			s.FeedbackReceived(tt.feedback)
			s.Close(t.Context())

			var got []bool
			for _, r := range rc.got {
				kind, params, err := mime.ParseMediaType(r.header.Get("Content-Type"))
				if err != nil {
					t.Fatal(err)
				}
				got = append(got, kind == "multipart/form-data")
				message := r.body
				if kind == "multipart/form-data" {
					form, err := multipart.NewReader(bytes.NewReader(r.body), params["boundary"]).ReadForm(1 << 20)
					if err != nil {
						t.Fatal(err)
					}
					message = []byte(form.Value["payload_json"][0])
					sent := form.File["files[0]"][0]
					f, err := sent.Open()
					if err != nil {
						t.Fatal(err)
					}
					if content, _ := io.ReadAll(f); string(content) != pixels || sent.Filename != "image.png" {
						t.Errorf("it sent %q as %q", content, sent.Filename)
					}
				}
				var m discordMessage
				if err := json.Unmarshal(message, &m); err != nil {
					t.Fatal(err)
				}
				if image := m.Embeds[0].Image; (image != nil) != got[len(got)-1] || image != nil && image.URL != "attachment://image.png" {
					t.Errorf("the message shows %v", image)
				}
				if bytes.Contains(r.body, []byte("Guest Name")) {
					t.Error("it says what the user's file was called")
				}
			}
			if !slices.Equal(got, tt.want) {
				t.Errorf("requests with the image: %v, want %v", got, tt.want)
			}
		})
	}
}

func TestSendingToDiscord(t *testing.T) {
	var got []*http.Request
	answers := []int{http.StatusOK, http.StatusNotFound}
	rc := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(answers[min(len(got), 1)])
		got = append(got, r)
	}))
	defer rc.Close()
	s, err := NewSender(slog.New(slog.DiscardHandler), "", nil, []Webhook{{ID: "chat", URL: rc.URL + "/hook?thread_id=7", Format: FormatDiscord, Events: []string{FeedbackReceived}}})
	if err != nil {
		t.Fatal(err)
	}
	for range 3 {
		s.FeedbackReceived(made())
	}
	s.Close(t.Context())
	// The second says the webhook was deleted, so there's no third.
	if len(got) != 2 {
		t.Fatalf("it got %d requests, want 2", len(got))
	}
	if q := got[0].URL.Query(); q.Get("wait") != "true" || q.Get("thread_id") != "7" {
		t.Errorf("its query is %v, want wait and the address's own", q)
	}
	if got[0].Header.Get("webhook-signature") != "" {
		t.Error("it's signed, with nothing to check it")
	}
}

func TestRetryAfter(t *testing.T) {
	for header, want := range map[string]time.Duration{
		"": 0, "65": 65 * time.Second, "-1": 0, "soon": 0, "999999999999": maxRetryAfter + time.Second,
	} {
		if got := retryAfter(header); got != want {
			t.Errorf("retryAfter(%q) = %s, want %s", header, got, want)
		}
	}
}
