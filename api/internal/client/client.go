// Package client talks to a Docqet server's API, for the commands that act
// on the server.
package client

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/docqet/docqet/api/internal/state"
)

var (
	// ErrNotFound is returned when the server has nothing for what was asked.
	ErrNotFound = errors.New("not found on the server")
	// ErrUnreachable is returned when nothing answered at the server's address.
	ErrUnreachable = errors.New("couldn't reach the server")
	// ErrUnauthenticated is returned when the server needs sign-in and the
	// request carried no token it accepts.
	ErrUnauthenticated = errors.New("the server needs sign-in: run `docqet login`, or set DOCQET_TOKEN")
	// ErrNoSignIn is returned by the sign-in calls to a server that has no
	// sign-in set up, so lets in anyone who can reach it.
	ErrNoSignIn = errors.New("the server has no sign-in set up: it lets in anyone who can reach it")
)

// Credentials returns the token to send the server, or "" to send none.
type Credentials func(ctx context.Context) (string, error)

// Client calls one Docqet server.
type Client struct {
	root  string
	base  string
	creds Credentials
	http  *http.Client
}

// New returns a Client for the server at server, such as
// https://docqet.example.com, sending the token creds gives with every call.
// creds may be nil, to send none.
func New(server string, creds Credentials) *Client {
	root := strings.TrimRight(server, "/")
	return &Client{root: root, base: root + "/api/v1", creds: creds, http: &http.Client{Timeout: time.Minute}}
}

// Token is a token the server issued, acting for someone.
type Token struct {
	ID         string     `json:"id"`
	Name       string     `json:"name"`
	Access     string     `json:"access"`
	Current    bool       `json:"current"`
	CreatedAt  time.Time  `json:"createdAt"`
	ExpiresAt  time.Time  `json:"expiresAt"`
	LastUsedAt *time.Time `json:"lastUsedAt,omitempty"`
}

// IssuedToken is a token just issued, with the token itself.
type IssuedToken struct {
	Token
	Secret string `json:"token"`
}

// TokenRequest is a token to ask someone to allow: what it's called, what it
// may do, as look, change or all, and for how many days.
type TokenRequest struct {
	Name   string
	Access string
	Days   int
}

// AllowURL is where a browser goes for someone to allow req, for the CLI
// listening on port, with its state and PKCE code challenge.
func (c *Client) AllowURL(req TokenRequest, port int, state, challenge string) string {
	q := url.Values{
		"name": {req.Name}, "access": {req.Access}, "days": {fmt.Sprint(req.Days)},
		"port": {fmt.Sprint(port)}, "state": {state}, "code_challenge": {challenge},
	}
	return c.root + "/auth/cli?" + q.Encode()
}

// HasSignIn reports whether the server has sign-in set up, or answers
// ErrNoSignIn.
func (c *Client) HasSignIn(ctx context.Context) error {
	status, err := c.call(ctx, http.MethodGet, c.root+"/auth/cli", nil, nil)
	switch {
	case status == http.StatusNotFound:
		return ErrNoSignIn
	case status == http.StatusBadRequest:
		return nil
	case err != nil:
		return err
	default:
		return fmt.Errorf("%s doesn't look like a Docqet server: its sign-in answered %d", c.root, status)
	}
}

// Redeem swaps the code a browser brought back for its token, with the
// verifier it was asked for with.
func (c *Client) Redeem(ctx context.Context, code, verifier string) (IssuedToken, error) {
	var t IssuedToken
	_, err := c.call(ctx, http.MethodPost, c.root+"/auth/token", map[string]string{"code": code, "verifier": verifier}, &t)
	return t, err
}

// ListTokens returns the tokens acting for whoever is asking, newest first.
func (c *Client) ListTokens(ctx context.Context) ([]Token, error) {
	return listAll[Token](ctx, c, "/tokens")
}

// CutOffToken ends one of them, or, as current, the one it's asking with.
func (c *Client) CutOffToken(ctx context.Context, id string) error {
	_, err := c.do(ctx, http.MethodDelete, "/tokens/"+url.PathEscape(id), nil, nil)
	return err
}

// Commit is a commit the server has applied for a project.
type Commit struct {
	Project     string    `json:"project"`
	Commit      string    `json:"commit"`
	CommittedAt time.Time `json:"committedAt"`
	AppliedAt   time.Time `json:"appliedAt"`
	// IndexedBy is the version of the docqet that indexed it, or empty when the
	// server doesn't know.
	IndexedBy string `json:"indexedBy"`
}

// Project is a project the server has states for.
type Project struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	LastCommit Commit `json:"lastCommit"`
	// Docqet is the version of the format its state is in, or empty from a
	// server that doesn't say.
	Docqet string `json:"docqet"`
}

// projectPath is where a project is among its product's.
func projectPath(k state.ProjectKey) string {
	return "/products/" + url.PathEscape(k.Product) + "/projects/" + url.PathEscape(k.Project)
}

// GetProject returns a project as of its latest applied commit, or
// ErrNotFound when nothing's been applied for it.
func (c *Client) GetProject(ctx context.Context, project state.ProjectKey) (Project, error) {
	var p Project
	_, err := c.do(ctx, http.MethodGet, projectPath(project), nil, &p)
	return p, err
}

// RemoveProject deletes a project from the server, with every commit applied
// for it, or returns ErrNotFound when nothing's been applied for it.
func (c *Client) RemoveProject(ctx context.Context, project state.ProjectKey) error {
	_, err := c.do(ctx, http.MethodDelete, projectPath(project), nil, nil)
	return err
}

// HasCommit reports whether the server has applied a project's commit.
func (c *Client) HasCommit(ctx context.Context, project state.ProjectKey, sha string) (bool, error) {
	_, err := c.do(ctx, http.MethodGet, projectPath(project)+"/commits/"+url.PathEscape(sha), nil, nil)
	if errors.Is(err, ErrNotFound) {
		return false, nil
	}
	return err == nil, err
}

// ApplyCommit sends a project's state at a commit. created reports whether
// the commit was new to the server, rather than replacing what it had.
func (c *Client) ApplyCommit(ctx context.Context, project state.ProjectKey, sha string, a state.Applied) (created bool, err error) {
	status, err := c.do(ctx, http.MethodPut, projectPath(project)+"/commits/"+url.PathEscape(sha), a, nil)
	return status == http.StatusCreated, err
}

// ProductProject is one of a product's projects, as the server last applied
// it.
type ProductProject struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Commit    string `json:"commit"`
	IndexedAt string `json:"indexedAt"`
}

// ListProductProjects returns a product's projects, or ErrNotFound when the
// server has none of them.
func (c *Client) ListProductProjects(ctx context.Context, product string) ([]ProductProject, error) {
	var projects []ProductProject
	_, err := c.do(ctx, http.MethodGet, "/products/"+url.PathEscape(product)+"/projects?size=500", nil, &projects)
	return projects, err
}

// GetState returns a project's state as of its latest applied commit, or
// ErrNotFound when nothing's been applied for it.
func (c *Client) GetState(ctx context.Context, project state.ProjectKey) (*state.State, error) {
	var st state.State
	if _, err := c.do(ctx, http.MethodGet, projectPath(project)+"/state", nil, &st); err != nil {
		return nil, err
	}
	return &st, nil
}

// Feedback is a piece of feedback the server keeps.
type Feedback struct {
	ID      string  `json:"id"`
	Project string  `json:"project"`
	Type    *string `json:"type"`
	Words   string  `json:"words"`
	Summary string  `json:"summary"`
	Page    string  `json:"page"`
	Address string  `json:"address"`
	User    string  `json:"user"`
	// From is user, or team for the team's own.
	From     string             `json:"from"`
	Metadata []FeedbackMetadata `json:"metadata"`
	Docs     []string           `json:"docs"`
	Group    *FeedbackGroup     `json:"group"`
	// Update is the update the user was reading when they gave it, by ID.
	Update  *string        `json:"update"`
	Closed  bool           `json:"closed"`
	Files   []FeedbackFile `json:"files"`
	GivenAt time.Time      `json:"givenAt"`
	// CanBeEmailed is whether the user said the team can write to them. Their
	// address is only in the UI.
	CanBeEmailed bool          `json:"canBeEmailed"`
	Error        *ErrorDetails `json:"error"`
}

// ErrorDetails are what broke for whoever gave feedback, and the app's last
// messages before it, oldest first. Nothing broke when it has no message.
type ErrorDetails struct {
	Message  string       `json:"message"`
	Stack    string       `json:"stack"`
	Browser  string       `json:"browser"`
	Messages []AppMessage `json:"messages"`
}

// AppMessage is something an app logged. Level is warn or error.
type AppMessage struct {
	Level string `json:"level"`
	Text  string `json:"text"`
}

// FeedbackMetadata is one thing sent along with feedback.
type FeedbackMetadata struct {
	Name  string `json:"name"`
	Value string `json:"value"`
}

// FeedbackGroup is a group of feedback about the same thing.
type FeedbackGroup struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// FeedbackFile is a picture or document on feedback.
type FeedbackFile struct {
	ObjectID string `json:"objectId"`
	Name     string `json:"name"`
	Size     int64  `json:"size"`
	Image    bool   `json:"image"`
}

// NewFeedback is feedback someone on the team adds. From is user or team.
type NewFeedback struct {
	Project string   `json:"project"`
	From    string   `json:"from"`
	User    string   `json:"user,omitempty"`
	Type    string   `json:"type,omitempty"`
	Words   string   `json:"words"`
	Summary string   `json:"summary,omitempty"`
	Docs    []string `json:"docs,omitempty"`
	Source  string   `json:"source,omitempty"`
}

// FeedbackChange is what to change of a piece of feedback. Anything nil stays
// as it is. An empty Type or Group is none.
type FeedbackChange struct {
	Type    *string   `json:"type,omitempty"`
	Summary *string   `json:"summary,omitempty"`
	Docs    *[]string `json:"docs,omitempty"`
	Closed  *bool     `json:"closed,omitempty"`
	Group   *string   `json:"group,omitempty"`
}

// On is which of the server's prototypes are on.
type On struct {
	Feedback bool `json:"feedback"`
	Updates  bool `json:"updates"`
}

// WhatsOn reports which of the server's prototypes are on.
func (c *Client) WhatsOn(ctx context.Context) (On, error) {
	var on On
	_, err := c.do(ctx, http.MethodGet, "/version", nil, &on)
	return on, err
}

// mostListed is the most of anything the server lists at once.
const mostListed = 500

// ListFeedback returns all of a product's feedback, newest first.
func (c *Client) ListFeedback(ctx context.Context, product string) ([]Feedback, error) {
	return listAll[Feedback](ctx, c, "/products/"+url.PathEscape(product)+"/feedback")
}

// listAll returns every page of a list.
func listAll[T any](ctx context.Context, c *Client, path string) ([]T, error) {
	var all []T
	for page := 1; ; page++ {
		var some []T
		if _, err := c.do(ctx, http.MethodGet, fmt.Sprintf("%s?page=%d&size=%d", path, page, mostListed), nil, &some); err != nil {
			return nil, err
		}
		all = append(all, some...)
		if len(some) < mostListed {
			return all, nil
		}
	}
}

// AddFeedback adds feedback as the team, or returns ErrNotFound when
// nothing's been applied for its project.
func (c *Client) AddFeedback(ctx context.Context, product string, f NewFeedback) (Feedback, error) {
	var added Feedback
	_, err := c.do(ctx, http.MethodPost, "/products/"+url.PathEscape(product)+"/feedback", f, &added)
	return added, err
}

// UpdateFeedback changes a piece of feedback, or returns ErrNotFound.
func (c *Client) UpdateFeedback(ctx context.Context, product, id string, change FeedbackChange) (Feedback, error) {
	var f Feedback
	_, err := c.do(ctx, http.MethodPatch, "/products/"+url.PathEscape(product)+"/feedback/"+url.PathEscape(id), change, &f)
	return f, err
}

// GroupFeedback puts two or more pieces of feedback together in a new group.
func (c *Client) GroupFeedback(ctx context.Context, product, name string, ids []string) (FeedbackGroup, error) {
	var g FeedbackGroup
	body := map[string]any{"name": name, "feedback": ids}
	_, err := c.do(ctx, http.MethodPost, "/products/"+url.PathEscape(product)+"/feedback-groups", body, &g)
	return g, err
}

// do sends a request to the API with body as JSON, and the token creds
// gives, and decodes a successful response into out. An error response
// becomes an error with the server's message. A body of []byte is sent as it
// is, not as JSON.
func (c *Client) do(ctx context.Context, method, path string, body, out any) (int, error) {
	return c.call(ctx, method, c.base+path, body, out)
}

func (c *Client) call(ctx context.Context, method, target string, body, out any) (int, error) {
	var reader io.Reader
	contentType := "application/json"
	if raw, ok := body.([]byte); ok {
		reader, contentType = bytes.NewReader(raw), "application/octet-stream"
	} else if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			return 0, err
		}
		reader = bytes.NewReader(data)
	}
	req, err := http.NewRequestWithContext(ctx, method, target, reader)
	if err != nil {
		return 0, err
	}
	if body != nil {
		req.Header.Set("Content-Type", contentType)
	}
	if c.creds != nil && !strings.HasPrefix(target, c.root+"/auth/") {
		token, err := c.creds(ctx)
		if err != nil {
			return 0, err
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return 0, fmt.Errorf("%w: %w", ErrUnreachable, err)
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode == http.StatusNotFound {
		return resp.StatusCode, ErrNotFound
	}
	if resp.StatusCode == http.StatusUnauthorized && !strings.HasPrefix(target, c.root+"/auth/") {
		return resp.StatusCode, ErrUnauthenticated
	}
	if resp.StatusCode >= 300 {
		var e struct {
			Error string `json:"error"`
		}
		_ = json.NewDecoder(resp.Body).Decode(&e)
		if e.Error == "" {
			e.Error = resp.Status
		}
		return resp.StatusCode, fmt.Errorf("the server refused it (%d): %s", resp.StatusCode, e.Error)
	}
	if out != nil {
		if err := json.NewDecoder(resp.Body).Decode(out); err != nil {
			return resp.StatusCode, fmt.Errorf("reading the server's response: %w", err)
		}
	}
	return resp.StatusCode, nil
}
