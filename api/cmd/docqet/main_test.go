package main

import (
	"runtime/debug"
	"testing"
)

func TestVersionOf(t *testing.T) {
	built := func(v string) *debug.BuildInfo { return &debug.BuildInfo{Main: debug.Module{Version: v}} }
	for _, tt := range []struct {
		name, stamped string
		info          *debug.BuildInfo
		want          string
	}{
		{"stamped", "v1.2.0", built("v1.1.0"), "v1.2.0"},
		{"installed with go install", "", built("v0.0.0-20261231223500-f4072c23ade6"), "v0.0.0-20261231223500-f4072c23ade6"},
		{"run from a checkout", "", built("(devel)"), "dev"},
		{"nothing known", "", nil, "dev"},
	} {
		if got := versionOf(tt.stamped, tt.info); got != tt.want {
			t.Errorf("%s: versionOf = %q, want %q", tt.name, got, tt.want)
		}
	}
}
