//go:build integration

package sqlite_test

import (
	"errors"
	"path/filepath"
	"reflect"
	"testing"
	"time"

	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/repositories/sqlite"
)

func must(t *testing.T, err error) {
	t.Helper()
	if err != nil {
		t.Fatal(err)
	}
}

func TestTokens(t *testing.T) {
	ctx := t.Context()
	db, err := database.Open(ctx, database.Config{Provider: database.SQLite, Path: filepath.Join(t.TempDir(), "docqet.db")})
	must(t, err)
	t.Cleanup(func() { _ = db.Close() })
	_, _, err = database.Migrate(ctx, db, database.SQLite)
	must(t, err)
	at := time.Date(2026, 12, 1, 9, 0, 0, 0, time.UTC)
	tokens := sqlite.NewTokenRepository(db)
	ada, eve := repositories.TokenOwner{Issuer: "https://id.example.com", Subject: "ada"}, repositories.TokenOwner{Issuer: "https://id.example.com", Subject: "eve"}

	code := repositories.TokenCode{
		Hash: "code", Challenge: "challenge", Name: "report", Access: "look", Owner: ada, Email: "ada@example.com",
		Refresh: []byte{1, 2}, CreatedAt: at, ExpiresAt: at.Add(time.Minute), TokenExpiresAt: at.Add(time.Hour),
	}
	must(t, tokens.CreateCode(ctx, code))
	if got, err := tokens.TakeCode(ctx, "code"); err != nil || !reflect.DeepEqual(got, code) {
		t.Errorf("TakeCode = %+v, %v, want %+v", got, err, code)
	}
	if _, err := tokens.TakeCode(ctx, "code"); !errors.Is(err, repositories.ErrNotFound) {
		t.Errorf("TakeCode again = %v, want ErrNotFound", err)
	}

	token := repositories.Token{
		ID: "1", Hash: "one", Name: "report", Access: "look", Owner: ada, Email: "ada@example.com", Refresh: []byte{1, 2},
		CreatedAt: at, ExpiresAt: at.Add(48 * time.Hour), CheckedAt: at, CheckAt: at.Add(time.Hour),
	}
	bare := repositories.Token{ID: "2", Hash: "two", Name: "laptop", Access: "all", Owner: ada, CreatedAt: at.Add(time.Minute), ExpiresAt: at.Add(24 * time.Hour), CheckedAt: at, CheckAt: at.Add(24 * time.Hour)}
	other := repositories.Token{ID: "3", Hash: "three", Name: "hers", Access: "all", Owner: eve, CreatedAt: at, ExpiresAt: at.Add(48 * time.Hour), CheckedAt: at, CheckAt: at.Add(time.Hour)}
	for _, tk := range []repositories.Token{token, bare, other} {
		must(t, tokens.Create(ctx, tk))
	}
	if got, err := tokens.List(ctx, ada); err != nil || !reflect.DeepEqual(got, []repositories.Token{bare, token}) {
		t.Errorf("List = %+v, %v, want only ada's, newest first", got, err)
	}

	used, until := at.Add(time.Hour), at.Add(time.Hour+time.Minute)
	must(t, tokens.SetUsed(ctx, "1", used))
	token.UsedAt = &used
	if ok, err := tokens.ClaimCheck(ctx, token, until); err != nil || !ok {
		t.Fatalf("ClaimCheck = %t, %v, want it claimed", ok, err)
	}
	if ok, err := tokens.ClaimCheck(ctx, token, until.Add(time.Minute)); err != nil || ok {
		t.Fatalf("ClaimCheck by another that read it before = %t, %v, want it refused", ok, err)
	}
	claimed := token
	claimed.CheckingUntil = &until
	if got, err := tokens.GetByHash(ctx, "one"); err != nil || !reflect.DeepEqual(got, claimed) {
		t.Errorf("GetByHash while it's checked = %+v, %v, want %+v", got, err, claimed)
	}
	check := repositories.TokenCheck{Email: "ada@new.example.com", Refresh: []byte{3}, CheckedAt: used, CheckAt: used.Add(time.Hour)}
	must(t, tokens.FinishCheck(ctx, "1", check))
	if ok, err := tokens.ClaimCheck(ctx, token, until); err != nil || ok {
		t.Fatalf("ClaimCheck by one that read it before it was checked = %t, %v, want it refused", ok, err)
	}
	token.Email, token.Refresh, token.CheckedAt, token.CheckAt = check.Email, check.Refresh, check.CheckedAt, check.CheckAt
	if got, err := tokens.GetByHash(ctx, "one"); err != nil || !reflect.DeepEqual(got, token) {
		t.Errorf("GetByHash = %+v, %v, want %+v", got, err, token)
	}

	if err := tokens.Delete(ctx, eve, "1"); !errors.Is(err, repositories.ErrNotFound) {
		t.Errorf("Delete someone else's = %v, want ErrNotFound", err)
	}
	must(t, tokens.Delete(ctx, ada, "1"))
	must(t, tokens.CreateCode(ctx, code))
	must(t, tokens.DeleteExpired(ctx, at.Add(24*time.Hour)))
	for _, hash := range []string{"one", "two"} {
		if _, err := tokens.GetByHash(ctx, hash); !errors.Is(err, repositories.ErrNotFound) {
			t.Errorf("GetByHash(%s) once it's gone = %v, want ErrNotFound", hash, err)
		}
	}
	if _, err := tokens.TakeCode(ctx, "code"); !errors.Is(err, repositories.ErrNotFound) {
		t.Errorf("TakeCode once it's expired = %v, want ErrNotFound", err)
	}
	if _, err := tokens.GetByHash(ctx, "three"); err != nil {
		t.Errorf("GetByHash of one that hasn't expired: %v", err)
	}
}
