//go:build e2e

// Package e2e runs the built docqet command the way people do, on the
// examples, and checks what it prints and how it exits. The examples'
// .docqet/state.json files are written by hand, so nothing here indexes them.
package e2e

import (
	"bytes"
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// docqet is the command these tests run, built once by TestMain.
var docqet string

func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "docqet-e2e")
	if err != nil {
		panic(err)
	}
	docqet = filepath.Join(dir, "docqet")
	build := exec.CommandContext(context.Background(), "go", "build", "-o", docqet, "../../cmd/docqet")
	build.Stdout, build.Stderr = os.Stdout, os.Stderr
	if err := build.Run(); err != nil {
		panic(err)
	}
	code := m.Run()
	_ = os.RemoveAll(dir)
	os.Exit(code)
}

// run runs docqet with args in an example, and returns what it printed and
// its exit code.
func run(t *testing.T, example string, args ...string) (string, int) {
	t.Helper()
	cmd := exec.CommandContext(t.Context(), docqet, append([]string{"-C", filepath.Join("../../examples", example)}, args...)...)
	var out bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &out
	err := cmd.Run()
	var exit *exec.ExitError
	switch {
	case err == nil:
		return out.String(), 0
	case errors.As(err, &exit):
		return out.String(), exit.ExitCode()
	default:
		t.Fatalf("docqet %v: %v", args, err)
		return "", 0
	}
}

// A project's persona docs are read and checked, and each one shows as
// written.
// docqet:verifies capability:record-a-persona
func TestRecordAPersona(t *testing.T) {
	out, code := run(t, "hotel-bookings", "check")
	if code != 0 {
		t.Fatalf("check exited %d, want 0:\n%s", code, out)
	}
	if strings.Contains(out, "persona:") {
		t.Errorf("check reported a persona, want none:\n%s", out)
	}

	out, code = run(t, "hotel-bookings", "show", "persona:front-desk-clerk")
	if code != 0 {
		t.Fatalf("show exited %d, want 0:\n%s", code, out)
	}
	for _, want := range []string{"Maria", "Front desk clerk", "capability:room-booking"} {
		if !strings.Contains(out, want) {
			t.Errorf("show persona:front-desk-clerk doesn't say %q:\n%s", want, out)
		}
	}
}
