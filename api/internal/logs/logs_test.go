package logs

import (
	"io"
	"testing"
)

// docqet:verifies rule:no-start-on-bad-configuration
func TestNewTakesOnlyWhatItKnows(t *testing.T) {
	for _, tt := range []struct {
		level, format string
		ok            bool
	}{
		{"", "", true},
		{"DEBUG", "text", true},
		{"warning", "json", true},
		{"verbose", "json", false},
		{"info", "xml", false},
	} {
		if _, err := New(io.Discard, tt.level, tt.format); (err == nil) != tt.ok {
			t.Errorf("New(%q, %q) = %v, want it taken: %t", tt.level, tt.format, err, tt.ok)
		}
	}
}
