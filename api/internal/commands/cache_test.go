package commands

import (
	"testing"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/cache"
)

func TestStateCache(t *testing.T) {
	for _, tt := range []struct {
		name string
		file map[string]string
		args []string
		want cache.ProviderName
	}{
		{name: "by default", want: cache.ProviderMemory},
		{name: "from the file", file: map[string]string{"cache-provider": "noop"}, want: cache.ProviderNoop},
		{name: "one there isn't", args: []string{"--cache-provider", "disk"}},
		{name: "room for none", file: map[string]string{"cache-memory-max-states": "0"}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			serveFlags(t, tt.file, func(cmd *cli.Command) {
				p, err := stateCache(cmd)
				if tt.want == "" {
					if err == nil {
						t.Errorf("stateCache = %s, want it refused", p.Name())
					}
					return
				}
				if err != nil || p.Name() != tt.want {
					t.Errorf("stateCache = %v, %v, want %s", p, err, tt.want)
				}
			}, tt.args...)
		})
	}
}
