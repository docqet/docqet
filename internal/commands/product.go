package commands

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/internal/check"
	"github.com/docqet/docqet/internal/client"
	"github.com/docqet/docqet/internal/project"
	"github.com/docqet/docqet/internal/state"
)

// serverOf is the server a project talks to: DOCQET_SERVER, or else the one
// its docqet.yaml names, or "" when neither says.
func serverOf(root string) (string, error) {
	if server := os.Getenv("DOCQET_SERVER"); server != "" {
		return server, nil
	}
	cfg, err := project.ReadConfig(os.DirFS(root))
	if err != nil {
		return "", err
	}
	return cfg.Server, nil
}

// keptDir is where --product keeps the other projects' states, in the
// project's .docqet folder, which is gitignored.
func keptDir(root string) string {
	return filepath.Join(root, ".docqet", "product")
}

// productStates returns the states of the other projects of ix's product, as
// the server last applied them, for --product, and adds them to ix's source.
// It keeps each in .docqet/product/<project>.json, and when the server can't
// be reached, it reads those instead, and the source says how old they are.
// This project always comes from ix, its working tree.
// docqet:implements capability:contribute-to-a-shared-doc capability:see-each-projects-part
// docqet:implements constraint:not-every-repository-readable
// docqet:tradeoff tradeoff:product-read-from-the-server
func productStates(ctx context.Context, cmd *cli.Command, ix *indexed) ([]*state.State, error) {
	_, id := product(cmd)
	st := ix.state
	switch {
	case st.Product == nil:
		return nil, errors.New("--product reads the rest of the project's product, and docqet.yaml names no product")
	case id != "" && id != st.Product.ID:
		return nil, fmt.Errorf("--product=%s names another product: this project is part of %s", id, st.Product.ID)
	}
	server, err := serverOf(ix.root)
	if err != nil {
		return nil, err
	}
	if server == "" {
		return nil, errors.New("--product reads the rest of the product from the server, and there's none: set server in docqet.yaml, or DOCQET_SERVER")
	}
	ix.source.Product = st.Product.ID

	others, err := fetchProduct(ctx, client.New(server), st, keptDir(ix.root))
	if err != nil {
		var unreachable *unreachableError
		if !errors.As(err, &unreachable) {
			return nil, err
		}
		kept, age, keptErr := readKept(keptDir(ix.root), st.Project.ID)
		if keptErr != nil || len(kept) == 0 {
			return nil, fmt.Errorf("%w, and no copy of the rest of the product is kept in .docqet/product", err)
		}
		for _, o := range kept {
			ix.source.Projects = append(ix.source.Projects, sourceProject{ID: o.Project.ID, From: "kept", Commit: o.Commit, IndexedAt: o.IndexedAt})
		}
		ix.source.Kept = age.Round(time.Minute).String()
		return kept, nil
	}
	for _, o := range others {
		ix.source.Projects = append(ix.source.Projects, sourceProject{ID: o.Project.ID, From: "server", Commit: o.Commit, IndexedAt: o.IndexedAt})
	}
	return others, nil
}

// unreachableError is a server that couldn't be reached, which --product
// falls back on its kept copies for.
type unreachableError struct{ err error }

func (e *unreachableError) Error() string { return e.err.Error() }
func (e *unreachableError) Unwrap() error { return e.err }

// fetchProduct fetches the states of st's product's other projects, keeping
// each in dir, and removing those kept for projects that aren't in it any
// more.
func fetchProduct(ctx context.Context, srv *client.Client, st *state.State, dir string) ([]*state.State, error) {
	projects, err := srv.ListProductProjects(ctx, st.Product.ID)
	switch {
	case errors.Is(err, client.ErrNotFound):
		projects = nil
	case err != nil:
		if strings.HasPrefix(err.Error(), "couldn't reach the server") {
			return nil, &unreachableError{err}
		}
		return nil, err
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	var out []*state.State
	keep := map[string]bool{}
	for _, p := range projects {
		if p.ID == st.Project.ID {
			continue
		}
		other, err := srv.GetState(ctx, p.ID)
		if errors.Is(err, client.ErrNotFound) {
			continue
		}
		if err != nil {
			return nil, err
		}
		if err := check.Validate(other); err != nil {
			return nil, fmt.Errorf("the server's state of %s can't be read here: %w. Apply it again with this version of docqet", p.ID, err)
		}
		data, err := json.Marshal(other)
		if err != nil {
			return nil, err
		}
		if err := os.WriteFile(filepath.Join(dir, p.ID+".json"), data, 0o644); err != nil {
			return nil, err
		}
		keep[p.ID+".json"] = true
		out = append(out, other)
	}
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}
	for _, e := range entries {
		if !keep[e.Name()] && strings.HasSuffix(e.Name(), ".json") {
			_ = os.Remove(filepath.Join(dir, e.Name()))
		}
	}
	return out, nil
}

// readKept reads the states kept in dir, other than this project's, and how
// long ago the oldest of them was kept.
func readKept(dir, this string) ([]*state.State, time.Duration, error) {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, 0, err
	}
	var (
		out []*state.State
		age time.Duration
	)
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".json") || strings.TrimSuffix(e.Name(), ".json") == this {
			continue
		}
		data, err := os.ReadFile(filepath.Join(dir, e.Name()))
		if err != nil {
			return nil, 0, err
		}
		var st state.State
		if err := json.Unmarshal(data, &st); err != nil {
			return nil, 0, fmt.Errorf("reading the kept copy %s: %w", e.Name(), err)
		}
		if err := check.Validate(&st); err != nil {
			return nil, 0, fmt.Errorf("the kept copy %s can't be read here: %w", e.Name(), err)
		}
		if info, err := e.Info(); err == nil {
			age = max(age, time.Since(info.ModTime()))
		}
		out = append(out, &st)
	}
	return out, age, nil
}
