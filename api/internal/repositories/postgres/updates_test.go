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
	objects := postgres.NewObjectRepository(db)
	object := repositories.Object{ID: "file", Project: project, Provider: "memory", ExternalReferenceID: "objects/file", Name: "a.png", ContentType: "image/png", Size: 3, CreatedAt: at}
	must(t, objects.Create(ctx, object))
	if got, err := objects.Get(ctx, project.Product, "file"); err != nil || got != object {
		t.Errorf("Get an object = %+v, %v, want %+v", got, err, object)
	}
	must(t, updates.AddFile(ctx, "1", "file", "A room"))
	if used, err := objects.InUse(ctx, "file"); err != nil || !used {
		t.Errorf("InUse = %t, %v, want the update to have it", used, err)
	}
	file := repositories.UpdateFile{Object: object, Description: "A room"}
	update.Files = []repositories.UpdateFile{file}
	if got, err := updates.Get(ctx, project.Product, "1"); err != nil || !reflect.DeepEqual(got, update) {
		t.Errorf("Get = %+v, %v, want %+v", got, err, update)
	}
	if got, err := updates.GetByFile(ctx, project.Product, "file"); err != nil || got.ID != "1" {
		t.Errorf("GetByFile = %+v, %v, want the update that has it", got, err)
	}
	if got, err := updates.List(ctx, project.Product); err != nil || !reflect.DeepEqual(got, []repositories.Update{update, draft}) {
		t.Errorf("List = %+v, %v, want the one published last first", got, err)
	}

	must(t, updates.DeleteRelease(ctx, "r1"))
	if got, err := updates.Get(ctx, project.Product, "1"); err != nil || got.Release != "" {
		t.Errorf("Get after DeleteRelease = %+v, %v, want it in none", got, err)
	}
	must(t, updates.RemoveFile(ctx, "1", "file"))
	_, fileErr := updates.GetByFile(ctx, project.Product, "file")
	if used, err := objects.InUse(ctx, "file"); err != nil || used {
		t.Errorf("InUse after RemoveFile = %t, %v, want nothing to have it", used, err)
	}
	must(t, updates.AddFile(ctx, "1", "file", "Again"))
	must(t, updates.Delete(ctx, "1"))
	must(t, objects.Delete(ctx, "file"))
	_, objectErr := objects.Get(ctx, project.Product, "file")
	_, getErr := updates.Get(ctx, project.Product, "1")
	_, releaseErr := updates.GetRelease(ctx, project.Product, "r1")
	for name, err := range map[string]error{"GetByFile": fileErr, "Get an object": objectErr, "Get": getErr, "GetRelease": releaseErr} {
		if !errors.Is(err, repositories.ErrNotFound) {
			t.Errorf("%s of one deleted = %v, want ErrNotFound", name, err)
		}
	}
}
