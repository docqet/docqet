//go:build integration

package postgres_test

import (
	"context"
	"errors"
	"strconv"
	"sync"
	"testing"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/repositories/postgres"
)

// Units of work that each read something, change it and write it back lose
// none of each other's changes, on more of them than there are connections.
func TestUnitsOfWorkLoseNoChanges(t *testing.T) {
	ctx, db := t.Context(), open(t)
	feedback, uow := postgres.NewFeedbackRepository(db), postgres.NewUnitOfWork(db)
	must(t, feedback.Create(ctx, repositories.Feedback{ID: "1", Project: project, Summary: "0", GivenAt: at}))

	const writers = 25
	errs := make([]error, writers)
	var wg sync.WaitGroup
	for i := range writers {
		wg.Go(func() {
			errs[i] = uow.Do(ctx, func(ctx context.Context) error {
				f, err := feedback.Get(ctx, project.Product, "1")
				if err != nil {
					return err
				}
				n, err := strconv.Atoi(f.Summary)
				if err != nil {
					return err
				}
				f.Summary = strconv.Itoa(n + 1)
				return feedback.Update(ctx, f)
			})
		})
	}
	wg.Wait()
	must(t, errors.Join(errs...))
	if f, err := feedback.Get(ctx, project.Product, "1"); err != nil || f.Summary != strconv.Itoa(writers) {
		t.Errorf("after %d changes it's %q, %v", writers, f.Summary, err)
	}
}

func TestUnitOfWorkRollsBack(t *testing.T) {
	ctx, db := t.Context(), open(t)
	states := postgres.NewStateRepository(db)
	failed := errors.New("failed")
	err := postgres.NewUnitOfWork(db).Do(ctx, func(ctx context.Context) error {
		if err := states.PutState(ctx, "h", []byte("{}")); err != nil {
			return err
		}
		return failed
	})
	if !errors.Is(err, failed) {
		t.Fatalf("Do = %v, want fn's error", err)
	}
	if got, err := states.ListStates(ctx, []string{"h"}); err != nil || len(got) != 0 {
		t.Errorf("ListStates after a rollback = %s, %v, want none", got, err)
	}
}
