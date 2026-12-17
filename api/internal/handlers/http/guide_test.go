package http

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/docqet/docqet/api/internal/guide"
)

func TestGuideHandlerServesTermsWithTheirDocs(t *testing.T) {
	g, err := guide.Load()
	if err != nil {
		t.Fatal(err)
	}
	r := chi.NewRouter()
	NewGuideHandler(g).RegisterRoutes(r)

	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/guide", nil))

	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want %d", rec.Code, http.StatusOK)
	}
	var got GuideResource
	if err := json.Unmarshal(rec.Body.Bytes(), &got); err != nil {
		t.Fatal(err)
	}
	if len(got.Choosing) == 0 || len(got.Categories) == 0 {
		t.Errorf("choosing has %d steps and %d categories, want some of each", len(got.Choosing), len(got.Categories))
	}
	gap := got.Terms["gap"]
	if gap.ID != "gap" || gap.Summary == "" {
		t.Errorf("gap = %+v, want its ID and summary", gap)
	}
	if gap.Doc == nil || len(gap.Doc.Choosing) == 0 || len(gap.Doc.Fields) == 0 {
		t.Errorf("gap's doc = %+v, want its choosing and fields", gap.Doc)
	}
	if got.Terms["readiness"].Doc != nil {
		t.Error("readiness has a doc, want only its meaning")
	}
}
