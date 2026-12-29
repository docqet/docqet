package mcp

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"runtime/debug"
	"strings"

	"github.com/go-chi/chi/v5"
	sdk "github.com/modelcontextprotocol/go-sdk/mcp"
)

// answer is what the API answered, in memory.
type answer struct {
	status int
	header http.Header
	body   bytes.Buffer
}

func (a *answer) Header() http.Header { return a.header }

func (a *answer) WriteHeader(status int) {
	if a.status == 0 {
		a.status = status
	}
}

func (a *answer) Write(p []byte) (int, error) {
	a.WriteHeader(http.StatusOK)
	return a.body.Write(p)
}

// segment is a part of a path a tool can name: a doc's, a project's, a
// product's, or a piece of feedback's ID. None can lead to another route.
var segment = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)

// call asks the API what a tool was asked, in the server itself, with the
// token the assistant sent, so a tool can never do what that token couldn't
// through the API, and is told the same when it can't. The path's parts follow
// /api/v1. With body, it's sent as JSON.
// docqet:implements rule:nothing-only-an-agent-can-do rule:a-tool-does-only-what-was-allowed
func (h *Handler) call(ctx context.Context, req *sdk.CallToolRequest, method string, parts []string, query url.Values, body any) (a *answer, err error) {
	for _, p := range parts {
		if !segment.MatchString(p) {
			return nil, fmt.Errorf("%q isn't an ID", p)
		}
	}
	var sent io.Reader
	if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			return nil, err
		}
		sent = bytes.NewReader(data)
	}
	// The MCP request's route isn't this one's.
	ctx = context.WithValue(ctx, chi.RouteCtxKey, nil)
	u := url.URL{Path: "/api/v1/" + strings.Join(parts, "/"), RawQuery: query.Encode()}
	r, err := http.NewRequestWithContext(ctx, method, u.String(), sent)
	if err != nil {
		return nil, err
	}
	if extra := req.GetExtra(); extra != nil {
		r.Header.Set("Authorization", extra.Header.Get("Authorization"))
	}
	if body != nil {
		r.Header.Set("Content-Type", "application/json")
	}

	// A tool runs outside the server's own handling of a request, which is
	// what keeps a panic from ending it.
	defer func() {
		if p := recover(); p != nil {
			h.logger.ErrorContext(ctx, "a tool panicked", "method", method, "path", u.Path, "panic", p, "stack", string(debug.Stack()))
			a, err = nil, errors.New("something went wrong")
		}
	}()
	a = &answer{header: http.Header{}}
	h.api.ServeHTTP(a, r)
	if a.status >= http.StatusBadRequest {
		var said struct {
			Error string `json:"error"`
		}
		if json.Unmarshal(a.body.Bytes(), &said) != nil || said.Error == "" {
			said.Error = strings.ToLower(http.StatusText(a.status))
		}
		return nil, errors.New(said.Error)
	}
	return a, nil
}

// object is a JSON object the API answered with.
type object = map[string]any

// read is a's body, as T.
func read[T any](a *answer) (T, error) {
	var v T
	if err := json.Unmarshal(a.body.Bytes(), &v); err != nil {
		return v, errors.New("something went wrong")
	}
	return v, nil
}

// pick is o with only the fields named, leaving out any that are empty.
func pick(o object, fields ...string) object {
	out := object{}
	for _, f := range fields {
		if v, ok := o[f]; ok && !empty(v) {
			out[f] = v
		}
	}
	return out
}

func empty(v any) bool {
	switch v := v.(type) {
	case nil:
		return true
	case string:
		return v == ""
	case []any:
		return len(v) == 0
	case map[string]any:
		return len(v) == 0
	}
	return false
}

// without is v with none of the fields named, however deep they are, and
// nothing empty.
func without(v any, fields map[string]bool) any {
	switch v := v.(type) {
	case []any:
		out := make([]any, len(v))
		for i, x := range v {
			out[i] = without(x, fields)
		}
		return out
	case map[string]any:
		out := object{}
		for name, x := range v {
			if !fields[name] && !empty(x) {
				out[name] = without(x, fields)
			}
		}
		return out
	}
	return v
}

// result is v as a tool's result.
func result(v any) (*sdk.CallToolResult, any, error) {
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(v); err != nil {
		return nil, nil, err
	}
	return &sdk.CallToolResult{Content: []sdk.Content{&sdk.TextContent{Text: strings.TrimSpace(b.String())}}}, nil, nil
}
