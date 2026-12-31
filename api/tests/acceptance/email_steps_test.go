//go:build acceptance

package acceptance

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"time"

	"github.com/cucumber/godog"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/webhooks"
)

// said is what the user said in the piece whose email matters, so a step can
// tell that whoever read it was given the piece at all.
const said = "The rate is wrong"

// emailSteps are who reads feedback from a user who can be emailed, and what
// each is told.
func (s *tool) emailSteps(sc *godog.ScenarioContext) {
	sc.Step(`^a user gave feedback and said they can be emailed at "([^"]*)"$`, func(ctx context.Context, address string) error {
		s.address = address
		return s.gave(ctx, repositories.Feedback{ID: openPiece, Words: said, Email: address, CanBeEmailed: true})
	})
	sc.Step(`^a user gave feedback saying "([^"]*)"$`, func(ctx context.Context, words string) error {
		return s.gave(ctx, repositories.Feedback{ID: "in-their-words", Words: words})
	})
	sc.Step(`^Ada reads the feedback in Docqet$`, func(ctx context.Context) error {
		return s.read(ctx, func(r *http.Request) {
			r.AddCookie(&http.Cookie{Name: "docqet_id", Value: s.provider.Token(map[string]any{"sub": "ada", "aud": oidctest.ClientID})})
		})
	})
	sc.Step(`^the command line, used by Ada, reads the feedback$`, func(ctx context.Context) error { return s.readWithToken(ctx, auth.AccessAll) })
	sc.Step(`^a tool Ada has let look reads the feedback$`, func(ctx context.Context) error { return s.readWithToken(ctx, auth.AccessLook) })
	sc.Step(`^an assistant Ada has connected reads the feedback$`, func(ctx context.Context) error {
		if err := s.let(ctx, auth.AccessLook); err != nil {
			return err
		}
		s.ask(ctx, "list_feedback", map[string]any{"product": "hotel"})
		return s.askErr
	})
	sc.Step(`^another tool is told of the feedback$`, s.tellAnother)

	sc.Step(`^she's told the user can be emailed at "([^"]*)"$`, func(address string) error {
		return s.wasTold(said, `"canBeEmailed":true`, `"email":"`+address+`"`)
	})
	sc.Step(`^it's told the user can be emailed, but not the address$`, func() error {
		return errors.Join(s.wasTold(said, `"canBeEmailed":true`), s.notTheAddress())
	})
	sc.Step(`^it isn't given the address$`, func() error { return errors.Join(s.wasTold(said), s.notTheAddress()) })
	sc.Step(`^it's told "([^"]*)"$`, func(words string) error { return s.wasTold(words) })
}

func (s *tool) gave(ctx context.Context, f repositories.Feedback) error {
	if err := s.start(ctx); err != nil {
		return err
	}
	f.Project, f.GivenAt = hotel("hotel-bookings"), time.Now()
	return s.feedback.Create(ctx, f)
}

// readWithToken reads the feedback with a token that has access, sent as a
// token is and as the UI's cookie, since either gets in.
func (s *tool) readWithToken(ctx context.Context, access auth.Access) error {
	if err := s.let(ctx, access); err != nil {
		return err
	}
	return errors.Join(
		s.read(ctx, func(r *http.Request) { r.Header.Set("Authorization", "Bearer "+s.secret) }),
		s.read(ctx, func(r *http.Request) { r.AddCookie(&http.Cookie{Name: "docqet_id", Value: s.secret}) }),
	)
}

// read reads the feedback, signed in by signIn, and keeps what it's told.
func (s *tool) read(ctx context.Context, signIn func(*http.Request)) error {
	r := httptest.NewRequestWithContext(ctx, http.MethodGet, "/api/v1/products/hotel/feedback", nil)
	signIn(r)
	w := httptest.NewRecorder()
	s.handler.ServeHTTP(w, r)
	if w.Code != http.StatusOK {
		return fmt.Errorf("reading the feedback was answered %d: %s", w.Code, w.Body)
	}
	s.told = append(s.told, w.Body.String())
	return nil
}

// tellAnother sends the event for the feedback to a receiver, in each format.
func (s *tool) tellAnother(ctx context.Context) error {
	var mu sync.Mutex
	var got []string
	receiver := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		mu.Lock()
		defer mu.Unlock()
		got = append(got, string(body))
		w.WriteHeader(http.StatusNoContent)
	}))
	defer receiver.Close()
	events := []string{webhooks.FeedbackReceived}
	hooks := []webhooks.Webhook{
		{ID: "inbox", URL: receiver.URL, Format: webhooks.FormatStandard, Events: events, Secrets: []string{"whsec_" + base64.StdEncoding.EncodeToString([]byte(strings.Repeat("a", 32)))}},
		{ID: "chat", URL: receiver.URL, Format: webhooks.FormatDiscord, Events: events},
	}
	sender, err := webhooks.NewSender(slog.New(slog.DiscardHandler), "https://docqet.example.com", nil, hooks)
	if err != nil {
		return err
	}
	f, err := s.feedback.Get(ctx, "hotel", openPiece)
	if err != nil {
		return err
	}
	if f.Email != s.address {
		return fmt.Errorf("the feedback has the address %q, want %q for it to be left out", f.Email, s.address)
	}
	sender.FeedbackReceived(f)
	sender.Close(ctx)
	if len(got) != len(hooks) {
		return fmt.Errorf("%d tools were told, want %d", len(got), len(hooks))
	}
	s.told = got
	return nil
}

// wasTold says whether each answer has all of want in it.
func (s *tool) wasTold(want ...string) error {
	if len(s.told) == 0 {
		return errors.New("nothing was told")
	}
	for _, told := range s.told {
		for _, w := range want {
			if !strings.Contains(told, w) {
				return fmt.Errorf("it's told %s, want %s in it", told, w)
			}
		}
	}
	return nil
}

func (s *tool) notTheAddress() error {
	for _, told := range s.told {
		if strings.Contains(told, s.address) {
			return fmt.Errorf("it's told the address: %s", told)
		}
	}
	return nil
}
