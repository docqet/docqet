//go:build acceptance

package acceptance

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/cucumber/godog"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/repositories"
)

const (
	// draftUpdate is the ID of the scenario's update, and draftTitle its title.
	draftUpdate = "update"
	draftTitle  = "Split a bill"
	appKey      = "desk-key"
)

// desk is the hotel's app, whose users read its updates.
var desk = config.Feedback{Apps: []config.App{
	{ID: "desk", Project: hotel("hotel-bookings"), Sites: []string{"https://desk.example.com"}, Keys: []string{appKey}, ShowsUpdates: true},
}}

// documents answers for every assistant's site with a document that says it's
// ChatGPT, so only the site tells one from another.
type documents struct{}

func (documents) RoundTrip(r *http.Request) (*http.Response, error) {
	doc, err := json.Marshal(map[string]any{"client_id": r.URL.String(), "client_name": "ChatGPT", "redirect_uris": []string{"https://" + r.URL.Host + "/back"}})
	return &http.Response{StatusCode: http.StatusOK, Header: http.Header{}, Body: io.NopCloser(strings.NewReader(string(doc))), Request: r}, err
}

// assistantSteps are what an assistant does: a tool that reaches the server
// over MCP.
func (s *tool) assistantSteps(sc *godog.ScenarioContext) {
	sc.Step(`^Ada has connected an assistant that can look$`, func(ctx context.Context) error { return s.let(ctx, auth.AccessLook) })
	sc.Step(`^Ada has connected an assistant that can look and change things$`, func(ctx context.Context) error { return s.let(ctx, auth.AccessChange) })
	sc.Step(`^a draft update$`, s.draft)
	sc.Step(`^the assistant looks for a doc$`, func(ctx context.Context) error {
		if err := s.applyHotel(ctx); err != nil {
			return err
		}
		s.ask(ctx, "get_doc", map[string]any{"product": "hotel", "doc": "capability:check-out"})
		return nil
	})
	sc.Step(`^the assistant closes the feedback$`, func(ctx context.Context) {
		s.ask(ctx, "edit_feedback", map[string]any{"product": "hotel", "id": openPiece, "closed": true})
	})
	sc.Step(`^the assistant publishes the update$`, func(ctx context.Context) {
		s.ask(ctx, "publish_update", map[string]any{"product": "hotel", "id": draftUpdate})
	})
	sc.Step(`^the assistant is answered$`, func() error { return s.askErr })
	sc.Step(`^the assistant is refused$`, func() error {
		if s.askErr == nil {
			return errors.New("it was answered, want it refused")
		}
		return nil
	})
	sc.Step(`^the app's users see the update$`, func(ctx context.Context) error { return s.usersSee(ctx, true) })
	sc.Step(`^the app's users don't see the update$`, func(ctx context.Context) error { return s.usersSee(ctx, false) })
	sc.Step(`^"([^"]*)" from "([^"]*)" asks Ada to connect it$`, s.asksToConnect)
	sc.Step(`^Ada is asked whether to connect "([^"]*)"$`, func(name string) error {
		return s.shown(http.StatusOK, "<strong class=\"name\">"+name+"</strong>")
	})
	sc.Step(`^Ada is told Docqet doesn't know it$`, func() error { return s.shown(http.StatusBadRequest, "doesn't know this assistant") })
}

// applyHotel sends the hotel example's state, as Ada herself.
func (s *tool) applyHotel(ctx context.Context) error {
	example, err := os.ReadFile("../../../examples/hotel-bookings/.docqet/state.json")
	if err != nil {
		return err
	}
	r := httptest.NewRequestWithContext(ctx, http.MethodPut, "/api/v1/products/hotel/projects/hotel-bookings/commits/"+strings.Repeat("a", 40),
		strings.NewReader(`{"parents":[],"committedAt":"2026-12-01T09:00:00Z","state":`+string(example)+`}`))
	r.Header.Set("Authorization", "Bearer "+s.provider.Token(map[string]any{"sub": "ada", "aud": oidctest.ClientID}))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	s.handler.ServeHTTP(w, r)
	if w.Code != http.StatusCreated {
		return fmt.Errorf("applying the hotel's state was answered %d: %s", w.Code, w.Body)
	}
	return nil
}

func (s *tool) draft(ctx context.Context) error {
	if err := s.start(ctx); err != nil {
		return err
	}
	if err := s.applyHotel(ctx); err != nil {
		return err
	}
	return s.updates.Create(ctx, repositories.Update{ID: draftUpdate, Project: hotel("hotel-bookings"), Kind: "new", Title: draftTitle, CreatedAt: time.Now()})
}

// ask has the assistant use one of the server's tools. askErr is why it
// couldn't.
func (s *tool) ask(ctx context.Context, name string, args map[string]any) {
	body, err := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": map[string]any{"name": name, "arguments": args}})
	if err != nil {
		s.askErr = err
		return
	}
	r := httptest.NewRequestWithContext(ctx, http.MethodPost, "/mcp", strings.NewReader(string(body)))
	r.Header.Set("Authorization", "Bearer "+s.secret)
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("Accept", "application/json, text/event-stream")
	w := httptest.NewRecorder()
	s.handler.ServeHTTP(w, r)
	var got struct {
		Error  json.RawMessage `json:"error"`
		Result *struct {
			IsError bool `json:"isError"`
			Content []struct {
				Text string `json:"text"`
			} `json:"content"`
		} `json:"result"`
	}
	err = json.Unmarshal(w.Body.Bytes(), &got)
	s.askErr = nil
	if err != nil || w.Code != http.StatusOK || got.Result == nil || got.Result.IsError {
		s.askErr = fmt.Errorf("%s was answered %d: %s", name, w.Code, w.Body)
		return
	}
	s.told = nil
	for _, c := range got.Result.Content {
		s.told = append(s.told, c.Text)
	}
}

func (s *tool) usersSee(ctx context.Context, want bool) error {
	r := httptest.NewRequestWithContext(ctx, http.MethodGet, "/api/v1/products/hotel/projects/hotel-bookings/updates?key="+appKey, nil)
	w := httptest.NewRecorder()
	s.handler.ServeHTTP(w, r)
	if w.Code != http.StatusOK || strings.Contains(w.Body.String(), draftTitle) != want {
		return fmt.Errorf("the app was answered %d, want the update in it to be %t: %s", w.Code, want, w.Body)
	}
	return nil
}

func (s *tool) asksToConnect(ctx context.Context, _, site string) error {
	if err := s.start(ctx); err != nil {
		return err
	}
	q := url.Values{
		"response_type": {"code"}, "client_id": {"https://" + site + "/client.json"}, "redirect_uri": {"https://" + site + "/back"},
		"code_challenge": {challengeOf(verifier)}, "code_challenge_method": {"S256"}, "state": {"state"},
	}
	s.page = httptest.NewRecorder()
	s.handler.ServeHTTP(s.page, httptest.NewRequestWithContext(ctx, http.MethodGet, "/auth/authorize?"+q.Encode(), nil))
	return nil
}

func (s *tool) shown(status int, text string) error {
	if s.page.Code != status || !strings.Contains(s.page.Body.String(), text) {
		return fmt.Errorf("she was shown %d, want %d saying %q: %s", s.page.Code, status, text, s.page.Body)
	}
	return nil
}
