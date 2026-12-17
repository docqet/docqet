package http

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/render"

	"github.com/docqet/docqet/api/internal/guide"
)

// docqet:tradeoff tradeoff:one-built-in-guide
// GuideHandler serves Docqet's guide, which is built into docqet and the same
// for every product, so it's read once and served as it is.
type GuideHandler struct {
	resource GuideResource
}

// NewGuideHandler returns a GuideHandler serving g.
func NewGuideHandler(g *guide.Guide) *GuideHandler {
	res := GuideResource{Choosing: g.Doc.Choosing, Categories: g.Categories, Terms: make(map[string]GuideTermResource, len(g.Terms))}
	for id, t := range g.Terms {
		tr := GuideTermResource{ID: id, Term: t}
		if r, ok := g.Resolve(id); ok {
			tr.Doc = r
		}
		res.Terms[id] = tr
	}
	return &GuideHandler{resource: res}
}

// RegisterRoutes mounts the guide.
func (h *GuideHandler) RegisterRoutes(r chi.Router) {
	r.Get("/guide", h.GetGuide)
}

// GuideResource is Docqet's guide: what its words mean, and how to choose,
// write and revisit each doc.
type GuideResource struct {
	// Choosing is where choosing what to write, if anything, starts.
	Choosing []guide.Step `json:"choosing"`
	// Categories list every term's ID, in order, by what it's about.
	Categories []guide.Category `json:"categories"`
	// Terms are every word, by ID.
	Terms map[string]GuideTermResource `json:"terms"`
}

// GuideTermResource is one of Docqet's words: what it means, and, for a doc
// type or a group of them, how to choose, write and revisit one, with every
// level it inherits from already applied.
type GuideTermResource struct {
	ID string `json:"id"`
	guide.Term
	Doc *guide.Resolved `json:"doc,omitempty"`
}

// GetGuide returns the whole guide.
// docqet:implements capability:look-up-a-docqet-word capability:decide-what-to-write
func (h *GuideHandler) GetGuide(w http.ResponseWriter, r *http.Request) {
	render.JSON(w, r, h.resource)
}
