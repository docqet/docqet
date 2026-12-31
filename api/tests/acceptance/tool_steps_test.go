//go:build acceptance

package acceptance

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/cucumber/godog"
	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/auth/oidctest"
	"github.com/docqet/docqet/api/internal/cache/noop"
	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/database"
	httphandlers "github.com/docqet/docqet/api/internal/handlers/http"
	mcphandlers "github.com/docqet/docqet/api/internal/handlers/mcp"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/repositories/sqlite"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
	"github.com/docqet/docqet/api/internal/storage/memory"
)

const (
	verifier = "the-tools-verifier"
	// openPiece is the ID of the scenario's piece of feedback.
	openPiece = "piece"
)

// tool is one scenario's tool acting for Ada: the server it calls, with sign-in
// through provider, its token there, and how its last call was answered.
type tool struct {
	t        *testing.T
	provider *oidctest.Issuer
	handler  http.Handler
	authn    *auth.Authenticator
	tokens   *services.TokenService
	issued   repositories.TokenRepository
	feedback repositories.FeedbackRepository
	updates  repositories.UpdateRepository

	owner    auth.Identity
	secret   string
	answered int
	// askErr is why an assistant's last call wasn't answered, and page what
	// Ada was last shown.
	askErr error
	page   *httptest.ResponseRecorder
	// address is the email of the user who gave the feedback, and told what
	// whoever read it last was told, once for each way they could.
	address string
	told    []string
}

func (s *tool) steps(sc *godog.ScenarioContext, t *testing.T) {
	s.t = t
	s.assistantSteps(sc)
	s.emailSteps(sc)
	sc.Step(`^a piece of feedback that's open$`, s.openFeedback)
	sc.Step(`^Ada has let a tool look$`, func(ctx context.Context) error { return s.let(ctx, auth.AccessLook) })
	sc.Step(`^Ada has let a tool look and change feedback and updates$`, func(ctx context.Context) error { return s.let(ctx, auth.AccessChange) })
	sc.Step(`^Ada is removed at the identity provider$`, func() { s.provider.Remove("ada") })
	sc.Step(`^the identity provider can't be reached$`, func() { s.provider.Down = true })
	sc.Step(`^(\d+) hours? pass(?:es)?$`, s.pass)
	sc.Step(`^the tool looks$`, func(ctx context.Context) { s.call(ctx, http.MethodGet, "/products/hotel/feedback", "") })
	sc.Step(`^the tool closes the feedback$`, func(ctx context.Context) {
		s.call(ctx, http.MethodPatch, "/products/hotel/feedback/"+openPiece, `{"closed": true}`)
	})
	sc.Step(`^the tool sends a project's state$`, func(ctx context.Context) {
		s.call(ctx, http.MethodPut, "/products/hotel/projects/hotel-bookings/commits/"+strings.Repeat("a", 40), "{}")
	})
	sc.Step(`^the tool is let in$`, s.letIn)
	sc.Step(`^the tool is refused$`, s.refused)
	sc.Step(`^the feedback is still open$`, func(ctx context.Context) error { return s.isClosed(ctx, false) })
	sc.Step(`^the feedback is closed$`, func(ctx context.Context) error { return s.isClosed(ctx, true) })
}

// start runs the server the scenario's tool calls, unless it's running.
func (s *tool) start(ctx context.Context) error {
	if s.handler != nil {
		return nil
	}
	s.provider = oidctest.New(s.t)
	var err error
	s.authn, err = auth.New(ctx, auth.Config{Issuer: s.provider.URL(), ClientID: oidctest.ClientID, ClientSecret: oidctest.ClientSecret, PublicURL: "https://docqet.example.com"})
	if err != nil {
		return err
	}
	db, err := database.Open(ctx, database.Config{Provider: database.SQLite, Path: filepath.Join(s.t.TempDir(), "docqet.db")})
	if err != nil {
		return err
	}
	s.t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(ctx, db, database.SQLite); err != nil {
		return err
	}

	logger := slog.New(slog.DiscardHandler)
	states, uow := sqlite.NewStateRepository(db), sqlite.NewUnitOfWork(db)
	s.feedback, s.issued = sqlite.NewFeedbackRepository(db), sqlite.NewTokenRepository(db)
	s.updates = sqlite.NewUpdateRepository(db)
	s.tokens = services.NewTokenService(s.issued, s.authn)
	signIn := httphandlers.NewAuthHandler(logger, s.authn, s.tokens)
	objects := services.NewObjectService(sqlite.NewObjectRepository(db), memory.NewProvider(), states)
	r := chi.NewRouter()
	httphandlers.NewFeedbackHandler(logger, services.NewFeedbackService(s.feedback, objects, states, uow, nil), services.NewFeedbackApps(config.Feedback{}), nil).
		RegisterRoutes(r.With(signIn.MiddlewareForUI))
	updates := httphandlers.NewUpdatesHandler(logger, services.NewUpdateService(s.updates, s.feedback, objects, states, uow), objects, services.NewFeedbackApps(desk))
	updates.RegisterAppRoutes(r)
	updates.RegisterRoutes(r.With(signIn.MiddlewareForUI))
	applied := services.NewStateService(states, uow, noop.NewProvider())
	latest := func(ctx context.Context) ([]*state.State, error) {
		all, err := applied.ListLatest(ctx)
		shown := make([]*state.State, len(all))
		for i, a := range all {
			shown[i] = a.State
		}
		return shown, err
	}
	r.Route("/api/v1", func(api chi.Router) {
		httphandlers.NewProjectsHandler(logger, applied).RegisterRoutes(api.With(signIn.Middleware))
		httphandlers.NewProductsHandler(logger, services.NewReadService(latest)).RegisterRoutes(api.With(signIn.Middleware))
	})
	assistants := httphandlers.NewAssistantsHandler(signIn, documents{})
	assistants.RegisterRoutes(r)
	r.With(assistants.Middleware).Handle(httphandlers.AssistantsPath, mcphandlers.NewHandler(logger, r, "test", true, true))
	s.handler = r
	return nil
}

func (s *tool) openFeedback(ctx context.Context) error {
	if err := s.start(ctx); err != nil {
		return err
	}
	return s.feedback.Create(ctx, repositories.Feedback{ID: openPiece, Project: hotel("hotel-bookings"), Words: "The rate is wrong", GivenAt: time.Now()})
}

// let has Ada sign in at the provider, and allow a tool access.
func (s *tool) let(ctx context.Context, access auth.Access) error {
	if err := s.start(ctx); err != nil {
		return err
	}
	challenge := challengeOf(verifier)
	code := s.provider.Code(challenge, map[string]any{"sub": "ada", "aud": oidctest.ClientID, "nonce": "nonce"})
	signedIn, owner, err := s.authn.Exchange(ctx, code, verifier, "nonce")
	if err != nil {
		return err
	}
	s.owner = owner
	code, err = s.tokens.Allow(ctx, services.TokenRequest{Name: "nightly report", Access: access, Days: 30, Challenge: challenge}, owner, signedIn.RefreshToken)
	if err != nil {
		return err
	}
	s.secret, _, err = s.tokens.Redeem(ctx, code, verifier, "")
	return err
}

func challengeOf(verifier string) string {
	sum := sha256.Sum256([]byte(verifier))
	return base64.RawURLEncoding.EncodeToString(sum[:])
}

// pass has hours go by for the tool's token, by putting back when the provider
// was last asked about Ada, and when to ask it next.
func (s *tool) pass(ctx context.Context, hours int) error {
	tokens, err := s.issued.List(ctx, repositories.TokenOwner{Issuer: s.owner.Issuer, Subject: s.owner.Subject})
	if err != nil {
		return err
	}
	if len(tokens) != 1 {
		return fmt.Errorf("ada has %d tokens, want the tool's", len(tokens))
	}
	t, d := tokens[0], time.Duration(hours)*time.Hour
	return s.issued.FinishCheck(ctx, t.ID, repositories.TokenCheck{Email: t.Email, Refresh: t.Refresh, CheckedAt: t.CheckedAt.Add(-d), CheckAt: t.CheckAt.Add(-d)})
}

func (s *tool) call(ctx context.Context, method, path, body string) {
	r := httptest.NewRequestWithContext(ctx, method, "/api/v1"+path, strings.NewReader(body))
	r.Header.Set("Authorization", "Bearer "+s.secret)
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	s.handler.ServeHTTP(w, r)
	s.answered = w.Code
}

func (s *tool) letIn() error {
	if s.answered != http.StatusOK {
		return fmt.Errorf("it was answered %d, want it let in", s.answered)
	}
	return nil
}

func (s *tool) refused() error {
	if !slices.Contains([]int{http.StatusUnauthorized, http.StatusForbidden, http.StatusServiceUnavailable}, s.answered) {
		return fmt.Errorf("it was answered %d, want it refused", s.answered)
	}
	return nil
}

func (s *tool) isClosed(ctx context.Context, want bool) error {
	f, err := s.feedback.Get(ctx, "hotel", openPiece)
	if err != nil {
		return err
	}
	if f.Closed != want {
		return errors.New("the feedback isn't as it should be: closed is " + fmt.Sprint(f.Closed))
	}
	return nil
}
