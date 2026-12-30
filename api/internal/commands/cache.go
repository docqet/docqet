package commands

import (
	"errors"
	"fmt"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/cache"
	cachememory "github.com/docqet/docqet/api/internal/cache/memory"
	cachenoop "github.com/docqet/docqet/api/internal/cache/noop"
)

// defaultCacheStates is how many states the memory cache keeps when
// CACHE_MEMORY_MAX_STATES is unset: more than most teams have projects, each
// with one latest state, and few enough for a small server's memory.
const defaultCacheStates = 64

// cacheFlags are what keeps the states the server has read. Each is in the
// configuration file too: --cache-provider is provider under cache.
func cacheFlags() []cli.Flag {
	return []cli.Flag{
		&cli.StringFlag{
			Name:    "cache-provider",
			Usage:   "the `PROVIDER` that keeps states already read, so pages load without reading them from the database again: memory, or noop, which keeps none",
			Value:   string(cache.ProviderMemory),
			Sources: cli.EnvVars("CACHE_PROVIDER"),
		},
		&cli.IntFlag{
			Name:    "cache-memory-max-states",
			Usage:   "the most states, a `NUMBER`, the memory provider keeps. Set it above the number of projects on the server, or their pages load slowly",
			Value:   defaultCacheStates,
			Sources: cli.EnvVars("CACHE_MEMORY_MAX_STATES"),
		},
	}
}

// stateCache builds the cache cacheFlags name.
func stateCache(cmd *cli.Command) (cache.Provider, error) {
	switch name := cache.ProviderName(cmd.String("cache-provider")); name {
	case cache.ProviderMemory:
		most := cmd.Int("cache-memory-max-states")
		if most < 1 {
			return nil, errors.New("CACHE_MEMORY_MAX_STATES has to be at least 1: to keep none, set CACHE_PROVIDER to noop")
		}
		return cachememory.NewProvider(most), nil
	case cache.ProviderNoop:
		return cachenoop.NewProvider(), nil
	default:
		return nil, fmt.Errorf("there's no cache provider %q: CACHE_PROVIDER is memory or noop", name)
	}
}
