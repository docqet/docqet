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

func TestFeedback(t *testing.T) {
	ctx, db := t.Context(), open(t)
	feedback := postgres.NewFeedbackRepository(db)

	file := repositories.Object{ID: "file", Project: project, Provider: "memory", ExternalReferenceID: "objects/file", Name: "a.png", ContentType: "image/png", Size: 3, CreatedAt: at}
	must(t, postgres.NewObjectRepository(db).Create(ctx, file))
	older := repositories.Feedback{
		ID: "1", Project: project, Type: "issue", Words: "It's slow?", Summary: "Slow", Page: "Rooms", Address: "/rooms", User: "u1",
		Metadata: []repositories.Metadata{{Name: "plan", Value: "pro"}}, Docs: []string{"capability:book"}, Update: "up", GivenAt: at,
		Files: []repositories.Object{file}, Email: "guest@example.com", CanBeEmailed: true,
		Error: &repositories.ErrorDetails{Message: "x is undefined", Stack: "at pay", Browser: "Firefox 140", Messages: []repositories.AppMessage{{Level: "warn", Text: "slow"}}},
	}
	newer := repositories.Feedback{ID: "2", Project: project, Words: "Nice", FromTeam: true, Metadata: []repositories.Metadata{}, Docs: []string{}, GivenAt: at.Add(time.Hour)}
	must(t, feedback.Create(ctx, older))
	must(t, feedback.Create(ctx, newer))

	if got, err := feedback.List(ctx, project.Product); err != nil || !reflect.DeepEqual(got, []repositories.Feedback{newer, older}) {
		t.Errorf("List = %+v, %v, want newest first", got, err)
	}
	_, getErr := feedback.Get(ctx, "museum", "1")
	_, groupErr := feedback.GetGroup(ctx, project.Product, "none")
	for name, err := range map[string]error{"Get": getErr, "GetGroup": groupErr} {
		if !errors.Is(err, repositories.ErrNotFound) {
			t.Errorf("%s of none = %v, want ErrNotFound", name, err)
		}
	}

	group := repositories.FeedbackGroup{ID: "g", Name: "Speed"}
	must(t, feedback.CreateGroup(ctx, project.Product, group))
	group.Name = "Slow pages"
	must(t, feedback.UpdateGroup(ctx, group))
	if got, err := feedback.GetGroup(ctx, project.Product, "g"); err != nil || got != group {
		t.Errorf("GetGroup = %+v, %v, want %+v", got, err, group)
	}
	older.Type, older.Summary, older.Docs, older.Group, older.Closed = "idea", "Faster", []string{}, &group, true
	must(t, feedback.Update(ctx, older))
	if got, err := feedback.Get(ctx, project.Product, "1"); err != nil || !reflect.DeepEqual(got, older) {
		t.Errorf("Get after Update = %+v, %v, want %+v", got, err, older)
	}
	if n, err := feedback.CountInGroup(ctx, "g"); err != nil || n != 1 {
		t.Errorf("CountInGroup = %d, %v, want 1", n, err)
	}
	must(t, feedback.DeleteGroup(ctx, "g"))
	if got, err := feedback.Get(ctx, project.Product, "1"); err != nil || got.Group != nil {
		t.Errorf("Get after DeleteGroup = %+v, %v, want it in none", got, err)
	}
	must(t, feedback.Delete(ctx, "1"))
	if got, err := feedback.List(ctx, project.Product); err != nil || !reflect.DeepEqual(got, []repositories.Feedback{newer}) {
		t.Errorf("List after Delete = %+v, %v, want only the other", got, err)
	}
}
