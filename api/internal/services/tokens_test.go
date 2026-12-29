package services

import (
	"bytes"
	"context"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"errors"
	"fmt"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/repositories/sqlite"
)

// rotating is a provider that replaces a refresh token each time it's used,
// and refuses any but the last, unless err says what it answers.
type rotating struct {
	mu    sync.Mutex
	last  string
	asked int
	err   error
	owner auth.Identity
}

func (p *rotating) Refresh(_ context.Context, refreshToken string) (auth.Tokens, auth.Identity, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.asked++
	if p.err != nil {
		return auth.Tokens{}, auth.Identity{}, p.err
	}
	if refreshToken != p.last {
		return auth.Tokens{}, auth.Identity{}, auth.ErrRefused
	}
	time.Sleep(20 * time.Millisecond) // long enough for others to come along
	p.last = fmt.Sprintf("refresh-%d", p.asked)
	return auth.Tokens{RefreshToken: p.last}, p.owner, nil
}

type tokenTest struct {
	*TokenService
	provider *rotating
	db       *sql.DB
	mu       sync.Mutex
	at       time.Time
}

func (tt *tokenTest) pass(d time.Duration) {
	tt.mu.Lock()
	defer tt.mu.Unlock()
	tt.at = tt.at.Add(d)
}

var ada = auth.Identity{Issuer: "https://id.example.com", Subject: "ada", Email: "ada@example.com"}

func newTokenTest(t *testing.T) *tokenTest {
	t.Helper()
	db, err := database.Open(t.Context(), database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")})
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	if _, _, err := database.Migrate(t.Context(), db, database.SQLite); err != nil {
		t.Fatal(err)
	}
	tt := &tokenTest{provider: &rotating{last: "refresh-0", owner: ada}, db: db, at: time.Date(2027, 1, 4, 9, 0, 0, 0, time.UTC)}
	tt.TokenService = NewTokenService(sqlite.NewTokenRepository(db), tt.provider)
	tt.now = func() time.Time {
		tt.mu.Lock()
		defer tt.mu.Unlock()
		return tt.at
	}
	return tt
}

// issue is a token for ada, lasting days.
func (tt *tokenTest) issue(t *testing.T, refreshToken string, days int) string {
	t.Helper()
	sum := sha256.Sum256([]byte("verifier"))
	code, err := tt.Allow(t.Context(), TokenRequest{Name: "report", Access: auth.AccessLook, Days: days, Challenge: base64.RawURLEncoding.EncodeToString(sum[:])}, ada, refreshToken)
	if err != nil {
		t.Fatal(err)
	}
	secret, _, err := tt.Redeem(t.Context(), code, "verifier", "")
	if err != nil {
		t.Fatal(err)
	}
	return secret
}

func (tt *tokenTest) wants(t *testing.T, secret string, want error) {
	t.Helper()
	id, err := tt.Verify(t.Context(), secret)
	if !errors.Is(err, want) {
		t.Fatalf("at %s, Verify = %v, want %v", tt.now(), err, want)
	}
	if err == nil && (id.Subject != "ada" || id.Access != auth.AccessLook || id.TokenID == "") {
		t.Fatalf("Verify = %+v, want ada, who may look", id)
	}
}

// docqet:verifies rule:a-tool-goes-when-its-person-does
func TestATokenGoesWhenItsPersonDoes(t *testing.T) {
	for name, gone := range map[string]error{"the provider refuses": auth.ErrRefused, "the rules no longer let them in": auth.ErrNotAllowed} {
		t.Run(name, func(t *testing.T) {
			tt := newTokenTest(t)
			secret := tt.issue(t, "refresh-0", 90)
			tt.provider.err = gone
			tt.pass(59 * time.Minute)
			tt.wants(t, secret, nil)
			tt.pass(time.Minute)
			tt.wants(t, secret, auth.ErrUnauthenticated)
			tt.provider.err = nil
			tt.wants(t, secret, auth.ErrUnauthenticated)
		})
	}

	t.Run("the provider answers about someone else", func(t *testing.T) {
		tt := newTokenTest(t)
		secret := tt.issue(t, "refresh-0", 90)
		tt.provider.owner.Subject = "eve"
		tt.pass(time.Hour)
		tt.wants(t, secret, auth.ErrUnauthenticated)
	})

	t.Run("the provider gave nothing to ask with", func(t *testing.T) {
		tt := newTokenTest(t)
		secret := tt.issue(t, "", 90)
		tt.pass(24*time.Hour - time.Second)
		tt.wants(t, secret, nil)
		tt.pass(time.Second)
		tt.wants(t, secret, auth.ErrUnauthenticated)
		if tt.provider.asked != 0 {
			t.Errorf("asked the provider %d times, with nothing to ask with", tt.provider.asked)
		}
	})
}

// docqet:verifies mechanism:oidc-authentication
func TestTheProviderIsAskedOnceAnHourOnlyWhenUsed(t *testing.T) {
	tt := newTokenTest(t)
	secret := tt.issue(t, "refresh-0", 90)
	for want := 1; want <= 3; want++ {
		tt.pass(5 * time.Hour)
		tt.wants(t, secret, nil)
		tt.wants(t, secret, nil)
		if tt.provider.asked != want {
			t.Fatalf("asked %d times, want %d, each with the refresh token before's replacement", tt.provider.asked, want)
		}
	}
	tt.pass(90 * 24 * time.Hour)
	tt.wants(t, secret, auth.ErrUnauthenticated)
}

// docqet:verifies mechanism:oidc-authentication
func TestRequestsAtOnceAskTheProviderOnce(t *testing.T) {
	tt := newTokenTest(t)
	secret := tt.issue(t, "refresh-0", 90)
	tt.pass(time.Hour)
	var wg sync.WaitGroup
	errs := make(chan error, 8)
	for range cap(errs) {
		wg.Go(func() {
			_, err := tt.Verify(context.Background(), secret)
			errs <- err
		})
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		if err != nil {
			t.Errorf("one of several at once: %v", err)
		}
	}
	if tt.provider.asked != 1 {
		t.Errorf("asked %d times, want once", tt.provider.asked)
	}
}

// docqet:verifies mechanism:oidc-authentication
func TestAnOutageAtTheProviderIsRiddenOutForAWhile(t *testing.T) {
	tt := newTokenTest(t)
	secret := tt.issue(t, "refresh-0", 90)
	tt.provider.err = auth.ErrUnavailable
	tt.pass(time.Hour)
	tt.wants(t, secret, nil)
	tt.wants(t, secret, nil)
	if tt.provider.asked != 1 {
		t.Errorf("asked %d times, want it left alone for a few minutes", tt.provider.asked)
	}
	tt.pass(3 * time.Hour)
	tt.wants(t, secret, ErrTokenUnchecked)
	tt.provider.err = nil
	tt.wants(t, secret, nil)
}

// Someone who gave up on a request doesn't lose the provider's replacement
// refresh token with it.
// docqet:verifies mechanism:oidc-authentication
func TestGivingUpOnARequestKeepsTheReplacement(t *testing.T) {
	tt := newTokenTest(t)
	secret := tt.issue(t, "refresh-0", 90)
	tt.pass(time.Hour)
	stored, err := tt.get(t.Context(), secret)
	if err != nil {
		t.Fatal(err)
	}
	given, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := tt.check(given, secret, stored); err != nil {
		t.Fatal(err)
	}
	tt.pass(time.Hour)
	tt.wants(t, secret, nil)
}

// docqet:verifies mechanism:oidc-authentication
func TestTheDatabaseGivesUpNoToken(t *testing.T) {
	tt := newTokenTest(t)
	secret := tt.issue(t, "refresh-0", 90)
	stored, err := tt.get(t.Context(), secret)
	if err != nil {
		t.Fatal(err)
	}
	if stored.Hash == secret || len(stored.Refresh) == 0 || bytes.Contains(stored.Refresh, []byte("refresh-0")) {
		t.Fatalf("kept %+v, want neither the token nor the refresh token readable", stored)
	}
	if _, err := unseal(stored.Hash, stored.Hash, stored.Refresh); err == nil {
		t.Error("the refresh token can be read with only what's in the database")
	}
}

// docqet:verifies capability:let-a-tool-act-for-you
func TestACodeRunsOut(t *testing.T) {
	tt := newTokenTest(t)
	sum := sha256.Sum256([]byte("verifier"))
	code, err := tt.Allow(t.Context(), TokenRequest{Name: "report", Access: auth.AccessLook, Days: 1, Challenge: base64.RawURLEncoding.EncodeToString(sum[:])}, ada, "")
	if err != nil {
		t.Fatal(err)
	}
	tt.pass(codeTTL)
	if _, _, err := tt.Redeem(t.Context(), code, "verifier", ""); !errors.Is(err, ErrTokenCodeRefused) {
		t.Fatalf("Redeem after it ran out = %v, want ErrTokenCodeRefused", err)
	}
}
