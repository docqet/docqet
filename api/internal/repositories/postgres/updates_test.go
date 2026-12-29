//go:build integration

package postgres_test

import (
	"errors"
	"reflect"
	"testing"
	"time"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/repositories/postgres"
)

func TestUpdates(t *testing.T) {
	ctx, db := t.Context(), open(t)
	updates := postgres.NewUpdateRepository(db)
	published := at.Add(2 * time.Hour)

	release := repositories.Release{ID: "r1", Project: project, Name: "Spring", CreatedAt: at}
	later := repositories.Release{ID: "r2", Project: project, Name: "Summer", CreatedAt: at.Add(time.Hour)}
	must(t, updates.CreateRelease(ctx, release))
	must(t, updates.CreateRelease(ctx, later))
	release.Name, release.Intro, release.PublishedAt = "Spring 2", "Hello", &published
	must(t, updates.UpdateRelease(ctx, release))
	if got, err := updates.GetRelease(ctx, project.Product, "r1"); err != nil || !reflect.DeepEqual(got, release) {
		t.Errorf("GetRelease = %+v, %v, want %+v", got, err, release)
	}
	if got, err := updates.ListReleases(ctx, project.Product); err != nil || !reflect.DeepEqual(got, []repositories.Release{release, later}) {
		t.Errorf("ListReleases = %+v, %v, want the one published last first", got, err)
	}

	update := repositories.Update{
		ID: "1", Project: project, Kind: "new", Title: "Faster?", Body: "Much", Docs: []string{"capability:book"}, Answers: []string{"f"},
		AskedFor: true, Commits: []string{"abcdef0"}, Release: "r1", DraftedBy: "ana", CreatedAt: at,
	}
	draft := repositories.Update{ID: "2", Project: project, Kind: "fixed", Title: "Typo", Docs: []string{}, Answers: []string{}, Commits: []string{}, CreatedAt: at.Add(time.Hour)}
	must(t, updates.Create(ctx, update))
	must(t, updates.Create(ctx, draft))
	update.Title, update.PublishedBy, update.PublishedAt = "Faster", "bo", &published
	must(t, updates.Update(ctx, update))
	file := repositories.UpdateFile{ID: "file", Name: "a.png", Description: "A room", ContentType: "image/png", Size: 3, Body: []byte{0, 1, 0xff}}
	must(t, updates.AddFile(ctx, "1", file))
	if got, err := updates.GetFile(ctx, "1", "file"); err != nil || !reflect.DeepEqual(got, file) {
		t.Errorf("GetFile = %+v, %v, want %+v", got, err, file)
	}
	// Files come without their bodies unless asked for.
	file.Body = nil
	update.Files = []repositories.UpdateFile{file}
	if got, err := updates.Get(ctx, project.Product, "1"); err != nil || !reflect.DeepEqual(got, update) {
		t.Errorf("Get = %+v, %v, want %+v", got, err, update)
	}
	if got, err := updates.List(ctx, project.Product); err != nil || !reflect.DeepEqual(got, []repositories.Update{update, draft}) {
		t.Errorf("List = %+v, %v, want the one published last first", got, err)
	}

	must(t, updates.DeleteRelease(ctx, "r1"))
	if got, err := updates.Get(ctx, project.Product, "1"); err != nil || got.Release != "" {
		t.Errorf("Get after DeleteRelease = %+v, %v, want it in none", got, err)
	}
	must(t, updates.DeleteFile(ctx, "1", "file"))
	_, fileErr := updates.GetFile(ctx, "1", "file")
	must(t, updates.AddFile(ctx, "1", repositories.UpdateFile{ID: "again", Body: []byte{1}}))
	must(t, updates.Delete(ctx, "1"))
	_, getErr := updates.Get(ctx, project.Product, "1")
	_, releaseErr := updates.GetRelease(ctx, project.Product, "r1")
	for name, err := range map[string]error{"GetFile": fileErr, "Get": getErr, "GetRelease": releaseErr} {
		if !errors.Is(err, repositories.ErrNotFound) {
			t.Errorf("%s of one deleted = %v, want ErrNotFound", name, err)
		}
	}
}
