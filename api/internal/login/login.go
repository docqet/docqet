// Package login keeps the CLI's sign-ins, one for each server, in the user's
// config directory, asks someone to allow a token through their browser, and
// says what to send a server: a token given, or else the stored sign-in.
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
	// signInWait bounds how long the CLI waits for the browser.
	signInWait = 5 * time.Minute
	// signInDays is how long a sign-in lasts while its person is let in.
	signInDays = 90
	// maxHost is the most of the machine's name a sign-in is named with.
	maxHost = 40
)

// ErrNotSignedIn is a sign-in that's run out.
var ErrNotSignedIn = errors.New("not signed in")

// Login is a sign-in to one server: a token it issued.
type Login struct {
	Server    string    `json:"server"`
	Token     string    `json:"token"`
	ExpiresAt time.Time `json:"expiresAt"`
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
// `--token` or DOCQET_TOKEN, or else the stored sign-in for server, or else
// nothing. It returns ErrNotSignedIn when the sign-in has run out.
// docqet:implements capability:programmatic-access capability:sign-in
// docqet:tradeoff tradeoff:ci-mints-its-own-token
func (s *Store) Credentials(server, token string) client.Credentials {
	if token != "" {
		return func(context.Context) (string, error) { return token, nil }
	}
	server = Normalize(server)
	return func(context.Context) (string, error) {
		l, err := s.Load(server)
		if errors.Is(err, fs.ErrNotExist) {
			return "", nil
		}
		if err != nil {
			return "", err
		}
		// One with no token is from before the server issued its own.
		if l.Token == "" || !time.Now().Before(l.ExpiresAt) {
			return "", fmt.Errorf("%w: your sign-in to %s has run out: run `docqet login`", ErrNotSignedIn, server)
		}
		return l.Token, nil
	}
}

// Allow asks someone to allow req on the server srv calls, in a browser that
// open shows the way to, and returns the token. The server sends the browser
// back to a port on 127.0.0.1 with a code only this process's PKCE verifier
// can redeem.
// docqet:implements mechanism:oidc-authentication capability:sign-in capability:let-a-tool-act-for-you
func Allow(ctx context.Context, srv *client.Client, req client.TokenRequest, open func(url string)) (client.IssuedToken, error) {
	if err := srv.HasSignIn(ctx); err != nil {
		return client.IssuedToken{}, err
	}
	ln, err := new(net.ListenConfig).Listen(ctx, "tcp", "127.0.0.1:0")
	if err != nil {
		return client.IssuedToken{}, err
	}
	state, verifier := rand.Text(), oauth2.GenerateVerifier()
	codes := make(chan string, 1)
	errs := make(chan error, 1)
	page := &http.Server{ReadHeaderTimeout: 10 * time.Second, Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if r.URL.Path != "/callback" || q.Get("state") != state {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		// A browser can ask for the page again, so only its first answer
		// counts.
		if e := q.Get("error"); e != "" {
			_, _ = fmt.Fprintln(w, "Docqet: that didn't go through. You can close this tab, and see why in your terminal.")
			select {
			case errs <- errors.New(e):
			default:
			}
			return
		}
		_, _ = fmt.Fprintln(w, "Docqet: allowed. You can close this tab.")
		select {
		case codes <- q.Get("code"):
		default:
		}
	})}
	go func() { _ = page.Serve(ln) }()
	defer func() { _ = page.Close() }()

	open(srv.AllowURL(req, ln.Addr().(*net.TCPAddr).Port, state, oauth2.S256ChallengeFromVerifier(verifier)))
	wait, cancel := context.WithTimeout(ctx, signInWait)
	defer cancel()
	select {
	case code := <-codes:
		return srv.Redeem(ctx, code, verifier)
	case err := <-errs:
		return client.IssuedToken{}, err
	case <-wait.Done():
		return client.IssuedToken{}, errors.New("it took too long to sign in: run it again")
	}
}

// SignIn signs in to the server srv calls through a browser, as Allow does,
// and keeps the sign-in, ending the one it replaces.
// docqet:implements capability:sign-in
func (s *Store) SignIn(ctx context.Context, server string, srv *client.Client, open func(url string)) (Login, error) {
	t, err := Allow(ctx, srv, client.TokenRequest{Name: signInName(), Access: "all", Days: signInDays}, open)
	if err != nil {
		return Login{}, err
	}
	before, beforeErr := s.Load(server)
	l := Login{Server: Normalize(server), Token: t.Secret, ExpiresAt: t.ExpiresAt}
	if err := s.Save(l); err != nil {
		return Login{}, err
	}
	if beforeErr == nil && before.Token != "" {
		// Nothing holds it any more. If it can't be ended, it's still listed,
		// to cut off, and runs out.
		_ = client.New(server, given(before.Token)).CutOffToken(ctx, "current")
	}
	return l, nil
}

// signInName is what a sign-in from this machine is called.
func signInName() string {
	host, err := os.Hostname()
	if err != nil || host == "" {
		return "docqet login"
	}
	if r := []rune(host); len(r) > maxHost {
		host = string(r[:maxHost])
	}
	return "docqet login on " + host
}

func given(token string) client.Credentials {
	return func(context.Context) (string, error) { return token, nil }
}

// SignOut ends the stored sign-in for server, there and here. One that's
// already gone is fine.
// docqet:implements capability:sign-out
func (s *Store) SignOut(ctx context.Context, server string) error {
	l, err := s.Load(server)
	if errors.Is(err, fs.ErrNotExist) {
		return nil
	}
	if err != nil {
		return err
	}
	var ended error
	if l.Token != "" {
		ended = client.New(server, given(l.Token)).CutOffToken(ctx, "current")
	}
	if err := os.Remove(s.path(server)); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return err
	}
	if ended != nil && !errors.Is(ended, client.ErrUnauthenticated) && !errors.Is(ended, client.ErrNotFound) {
		return fmt.Errorf("forgot the sign-in, but couldn't end it on the server, where it works until it runs out or you cut it off with `docqet token revoke`: %w", ended)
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

func (s *Store) path(server string) string {
	sum := sha256.Sum256([]byte(Normalize(server)))
	return filepath.Join(s.Dir, hex.EncodeToString(sum[:8])+".json")
}
