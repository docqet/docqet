// Package login keeps the CLI's sign-ins, one for each server, in the user's
// config directory, renews them through the server, and says what to send a
// server: a token given, or else the stored sign-in.
package login

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"golang.org/x/oauth2"

	"github.com/docqet/docqet/api/internal/client"
)

const (
	// renewBefore is how long before it expires a sign-in is renewed, so a
	// token doesn't run out between being read and being checked.
	renewBefore = time.Minute
	// lockWait bounds how long a command waits for another renewing the same
	// sign-in, and how old a lock must be to count as left behind.
	lockWait = 30 * time.Second
	// signInWait bounds how long docqet login waits for the browser.
	signInWait = 5 * time.Minute
)

// ErrNotSignedIn is a sign-in that's missing, or that ran out and can't be
// renewed.
var ErrNotSignedIn = errors.New("not signed in")

// Login is a sign-in to one server.
type Login struct {
	Server string `json:"server"`
	client.Tokens
}

// Store keeps sign-ins in a directory, one file for each server.
type Store struct {
	Dir string
}

// DefaultStore keeps sign-ins in the user's config directory, outside every
// repository.
func DefaultStore() (*Store, error) {
	dir, err := os.UserConfigDir()
	if err != nil {
		return nil, fmt.Errorf("finding where to keep sign-ins: %w", err)
	}
	return &Store{Dir: filepath.Join(dir, "docqet", "logins")}, nil
}

// Normalize is a server's address as sign-ins are kept by it, with no
// trailing slash.
func Normalize(server string) string {
	return strings.TrimRight(server, "/")
}

// Credentials is what the CLI sends server: token when one is given, as
// `--token` or DOCQET_TOKEN, sent as it is and never renewed, or else the
// stored sign-in for server, renewed when it's run out, or else nothing.
// docqet:implements capability:programmatic-access capability:sign-in
// docqet:tradeoff tradeoff:ci-mints-its-own-token
func (s *Store) Credentials(server, token string) client.Credentials {
	if token != "" {
		return func(context.Context) (string, error) { return token, nil }
	}
	server = Normalize(server)
	return func(ctx context.Context) (string, error) {
		t, err := s.Token(ctx, server, client.New(server, nil))
		if errors.Is(err, fs.ErrNotExist) {
			return "", nil
		}
		return t, err
	}
}

// Token is the ID token of the stored sign-in for server, renewed through
// srv when it's about to run out. Renewing holds a lock, so commands run at
// once, as an agent runs them, don't each redeem the same refresh token: a
// provider that rotates them would leave all but one with a dead one. It
// returns fs.ErrNotExist when there's no sign-in, and ErrNotSignedIn when it
// can't be renewed.
func (s *Store) Token(ctx context.Context, server string, srv *client.Client) (string, error) {
	l, err := s.Load(server)
	if err != nil {
		return "", err
	}
	if fresh(l) {
		return l.IDToken, nil
	}
	unlock, err := s.lock(ctx, server)
	if err != nil {
		return "", err
	}
	defer unlock()
	if l, err = s.Load(server); err != nil {
		return "", err
	}
	if fresh(l) {
		return l.IDToken, nil
	}
	if l.RefreshToken == "" {
		return "", fmt.Errorf("%w: your sign-in to %s has run out: run `docqet login`", ErrNotSignedIn, server)
	}
	t, err := srv.Refresh(ctx, l.RefreshToken)
	if err != nil {
		return "", fmt.Errorf("%w: your sign-in to %s has run out and couldn't be renewed (%w): run `docqet login`", ErrNotSignedIn, server, err)
	}
	if t.RefreshToken == "" {
		t.RefreshToken = l.RefreshToken
	}
	l.Tokens = t
	if err := s.Save(l); err != nil {
		return "", err
	}
	return l.IDToken, nil
}

// SignIn signs in to the server srv calls through a browser, which open
// shows the way to, and keeps the sign-in. The server's sign-in sends the
// browser back to a port on 127.0.0.1 with a code only this process's PKCE
// verifier can redeem.
// docqet:implements capability:sign-in
func (s *Store) SignIn(ctx context.Context, server string, srv *client.Client, open func(url string)) (Login, error) {
	if err := srv.HasSignIn(ctx); err != nil {
		return Login{}, err
	}
	ln, err := new(net.ListenConfig).Listen(ctx, "tcp", "127.0.0.1:0")
	if err != nil {
		return Login{}, err
	}
	state, nonce, verifier := rand.Text(), rand.Text(), oauth2.GenerateVerifier()
	codes := make(chan string, 1)
	errs := make(chan error, 1)
	page := &http.Server{ReadHeaderTimeout: 10 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if r.URL.Path != "/callback" || q.Get("state") != state {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		if e := q.Get("error"); e != "" {
			_, _ = fmt.Fprintln(w, "Docqet: the identity provider didn't sign you in. You can close this tab.")
			errs <- fmt.Errorf("the identity provider didn't sign you in: %s", e)
			return
		}
		_, _ = fmt.Fprintln(w, "Docqet: you're signed in. You can close this tab.")
		codes <- q.Get("code")
	})}
	go func() { _ = page.Serve(ln) }()
	defer func() { _ = page.Close() }()

	open(srv.SignInURL(ln.Addr().(*net.TCPAddr).Port, state, nonce, oauth2.S256ChallengeFromVerifier(verifier)))
	wait, cancel := context.WithTimeout(ctx, signInWait)
	defer cancel()
	var code string
	select {
	case code = <-codes:
	case err := <-errs:
		return Login{}, err
	case <-wait.Done():
		return Login{}, errors.New("signing in took too long: run `docqet login` again")
	}
	t, err := srv.Exchange(ctx, code, verifier, nonce)
	if err != nil {
		return Login{}, err
	}
	l := Login{Server: Normalize(server), Tokens: t}
	return l, s.Save(l)
}

// SignOut revokes the stored sign-in for server through srv, and forgets
// it. A sign-in that's already gone is fine.
// docqet:implements capability:sign-out
func (s *Store) SignOut(ctx context.Context, server string, srv *client.Client) error {
	l, err := s.Load(server)
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	revoked := srv.Revoke(ctx, l.RefreshToken)
	if err := os.Remove(s.path(server)); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	if revoked != nil && !errors.Is(revoked, client.ErrNoSignIn) {
		return fmt.Errorf("forgot the sign-in, but the server couldn't revoke it: %w", revoked)
	}
	return nil
}

// Load reads the sign-in for server, or fs.ErrNotExist.
func (s *Store) Load(server string) (Login, error) {
	var l Login
	data, err := os.ReadFile(s.path(server))
	if err != nil {
		return l, err
	}
	if err := json.Unmarshal(data, &l); err != nil {
		return l, fmt.Errorf("reading your sign-in to %s: %w", server, err)
	}
	return l, nil
}

// Save keeps a sign-in, readable only by the user.
func (s *Store) Save(l Login) error {
	if err := os.MkdirAll(s.Dir, 0o700); err != nil {
		return err
	}
	data, err := json.Marshal(l)
	if err != nil {
		return err
	}
	tmp := s.path(l.Server) + ".tmp"
	if err := os.WriteFile(tmp, data, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, s.path(l.Server))
}

// lock takes the lock on server's sign-in, waiting for another command
// holding it, and taking over one left behind.
func (s *Store) lock(ctx context.Context, server string) (func(), error) {
	if err := os.MkdirAll(s.Dir, 0o700); err != nil {
		return nil, err
	}
	name := s.path(server) + ".lock"
	deadline := time.Now().Add(lockWait)
	for {
		f, err := os.OpenFile(name, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0o600)
		if err == nil {
			_ = f.Close()
			return func() { _ = os.Remove(name) }, nil
		}
		if !errors.Is(err, fs.ErrExist) {
			return nil, err
		}
		if info, err := os.Stat(name); err == nil && time.Since(info.ModTime()) > lockWait {
			_ = os.Remove(name)
			continue
		}
		if time.Now().After(deadline) {
			return nil, fmt.Errorf("another docqet is renewing your sign-in to %s and hasn't finished: if none is, remove %s", server, name)
		}
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-time.After(50 * time.Millisecond):
		}
	}
}

func (s *Store) path(server string) string {
	sum := sha256.Sum256([]byte(Normalize(server)))
	return filepath.Join(s.Dir, hex.EncodeToString(sum[:8])+".json")
}

func fresh(l Login) bool {
	return l.IDToken != "" && time.Until(l.Expiry) > renewBefore
}
