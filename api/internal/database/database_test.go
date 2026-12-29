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
			config: Config{Provider: "mysql"},
			want:   `database provider "mysql" isn't supported`,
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
		{
			name:   "postgres without a URL",
			config: Config{Provider: Postgres},
			want:   "set DATABASE_URL",
		},
		{
			name:   "postgres with a URL it can't read",
			config: Config{Provider: Postgres, URL: "postgres://docqet:secret@db.example.com:port/docqet"},
			want:   "DATABASE_URL isn't a Postgres URL",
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
			if strings.Contains(err.Error(), "secret") {
				t.Errorf("Open error = %q, want no password in it", err)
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
		{
			name:   "postgres is its host and database, never its password",
			config: Config{Provider: Postgres, URL: "postgres://docqet:secret@db.example.com:5432/docqet?sslmode=verify-full"},
			want:   "db.example.com/docqet",
		},
		{
			name:   "postgres without a usable URL",
			config: Config{Provider: Postgres, URL: "postgres://docqet:secret@db.example.com:port/docqet"},
			want:   "postgres",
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
