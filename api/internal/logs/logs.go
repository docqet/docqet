// Package logs builds docqet's structured logger (log/slog). Only the
// commands that serve log: the rest print their results instead.
package logs

import (
	"errors"
	"io"
	"log/slog"
	"strings"
)

// New builds a logger that writes to w. level is one of "debug", "info",
// "warn" or "error", and format is "json" or "text". Either left empty is as if
// it weren't given: "info", and "json". Anything else is refused.
// docqet:implements rule:no-start-on-bad-configuration
func New(w io.Writer, level, format string) (*slog.Logger, error) {
	opts := &slog.HandlerOptions{}
	switch strings.ToLower(level) {
	case "debug":
		opts.Level = slog.LevelDebug
	case "info", "":
		opts.Level = slog.LevelInfo
	case "warn", "warning":
		opts.Level = slog.LevelWarn
	case "error":
		opts.Level = slog.LevelError
	default:
		return nil, errors.New("LOG_LEVEL isn't debug, info, warn or error")
	}
	switch strings.ToLower(format) {
	case "json", "":
		return slog.New(slog.NewJSONHandler(w, opts)), nil
	case "text":
		return slog.New(slog.NewTextHandler(w, opts)), nil
	default:
		return nil, errors.New("LOG_FORMAT isn't json or text")
	}
}
