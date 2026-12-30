package commands

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

// A repository says which server is its own, so one could name a server that
// keeps whatever token it's sent.
// docqet:verifies mechanism:oidc-authentication rule:a-token-goes-only-where-its-user-said
func TestATokenGoesOnlyToAServerItsUserNamed(t *testing.T) {
	var sent []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sent = append(sent, r.Header.Get("Authorization"))
		http.NotFound(w, r)
	}))
	t.Cleanup(srv.Close)
	repo := t.TempDir()
	t.Chdir(repo)
	t.Setenv("XDG_CONFIG_HOME", t.TempDir())
	yaml := "server: " + srv.URL + "\nproject:\n  id: desk\n  name: Desk\n"
	if err := os.WriteFile(filepath.Join(repo, "docqet.yaml"), []byte(yaml), 0o644); err != nil {
		t.Fatal(err)
	}

	tests := []struct {
		name                    string
		token, serverEnv        string
		args                    []string
		wantRefused, wantBearer bool
	}{
		{name: "a token, and a server only docqet.yaml names", token: "secret", wantRefused: true},
		{name: "a token flag, and a server only docqet.yaml names", args: []string{"--token", "secret"}, wantRefused: true},
		{name: "a token, and DOCQET_SERVER", token: "secret", serverEnv: srv.URL, wantBearer: true},
		{name: "a token, and --server", token: "secret", args: []string{"--server", srv.URL}, wantBearer: true},
		{name: "no token"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sent = nil
			t.Setenv("DOCQET_TOKEN", tt.token)
			t.Setenv("DOCQET_SERVER", tt.serverEnv)
			var out bytes.Buffer
			root := Root("docqet", "dev")
			root.Writer, root.ErrWriter = &out, &out
			err := root.Run(t.Context(), slices.Concat([]string{"docqet"}, tt.args, []string{"remove", "desk/desk"}))
			if err == nil {
				t.Fatal("remove succeeded, want an error either way: the server has no projects")
			}
			if tt.wantRefused {
				if len(sent) > 0 || !strings.Contains(err.Error(), "DOCQET_SERVER") || strings.Contains(err.Error(), "secret") {
					t.Errorf("sent %d requests, with error %q, want none, and to be told to set DOCQET_SERVER", len(sent), err)
				}
				return
			}
			if len(sent) == 0 || (sent[0] == "Bearer secret") != tt.wantBearer {
				t.Errorf("sent %q, want the token sent = %t", sent, tt.wantBearer)
			}
		})
	}
}
