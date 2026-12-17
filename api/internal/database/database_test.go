package database

import (
	"context"
	"strings"
	"testing"
)

func TestOpenRefuses(t *testing.T) {
	tests := []struct {
		name   string
		config Config
		want   string
	}{
		{
			name:   "an unknown provider",
			config: Config{Provider: "postgres"},
			want:   `database provider "postgres" isn't supported`,
		},
		{
			name:   "turso without a URL",
			config: Config{Provider: Turso, AuthToken: "token"},
			want:   "set DATABASE_URL and DATABASE_AUTH_TOKEN",
		},
		{
			name:   "turso without a token",
			config: Config{Provider: Turso, URL: "libsql://db.example.turso.io"},
			want:   "set DATABASE_URL and DATABASE_AUTH_TOKEN",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			db, err := Open(context.Background(), tt.config)
			if err == nil {
				_ = db.Close()
				t.Fatal("Open succeeded, want an error")
			}
			if !strings.Contains(err.Error(), tt.want) {
				t.Errorf("Open error = %q, want it to contain %q", err, tt.want)
			}
		})
	}
}

func TestConfigName(t *testing.T) {
	tests := []struct {
		name   string
		config Config
		want   string
	}{
		{
			name:   "sqlite is its path",
			config: Config{Provider: SQLite, Path: "data/docqet.db"},
			want:   "data/docqet.db",
		},
		{
			name:   "turso is its host, never its token",
			config: Config{Provider: Turso, URL: "libsql://db.example.turso.io", AuthToken: "secret"},
			want:   "db.example.turso.io",
		},
		{
			name:   "turso without a usable URL",
			config: Config{Provider: Turso, URL: "not a url", AuthToken: "secret"},
			want:   "turso",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.config.Name(); got != tt.want {
				t.Errorf("Name() = %q, want %q", got, tt.want)
			}
		})
	}
}
