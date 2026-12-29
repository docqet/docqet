package mcp

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"

	sdk "github.com/modelcontextprotocol/go-sdk/mcp"
)

// docTypes are the types of doc a tool can name, by the API's name for them
// all.
var docTypes = map[string]string{
	"area": "areas", "feature": "features", "capability": "capabilities", "rule": "rules", "concept": "concepts", "entry": "entries",
	"persona": "personas", "problem": "problems", "initiative": "initiatives", "mechanism": "mechanisms", "component": "components",
	"archetype": "archetypes", "gap": "gaps", "tradeoff": "tradeoffs", "decision": "decisions",
}

const (
	// pageSize is how many a list gives at a time, which has to fit in what an
	// assistant can read.
	pageSize = 50
	// nextSteps is how many of a status's next steps are given.
	nextSteps = 5
)

// notForAssistants are the parts of a doc left out: where its files are, and
// what's worked out for the UI's charts, which would crowd out the rest.
var notForAssistants = map[string]bool{"from": true, "evidence": true, "places": true, "exposedTo": true, "parts": true, "steps": true, "ruleStandings": true, "standings": true}

// scope narrows what's asked about to part of a product.
type scope struct {
	Project    string `json:"project,omitempty" jsonschema:"only this project's, by its ID"`
	Area       string `json:"area,omitempty" jsonschema:"only what's in this area, by its ID"`
	Feature    string `json:"feature,omitempty" jsonschema:"only what's in this feature, by its ID"`
	Persona    string `json:"persona,omitempty" jsonschema:"only what's for this persona, by its ID"`
	Initiative string `json:"initiative,omitempty" jsonschema:"only what's in this initiative, by its ID"`
}

func (s scope) query() url.Values {
	q := url.Values{}
	for name, v := range map[string]string{"project": s.Project, "area": s.Area, "feature": s.Feature, "persona": s.Persona, "initiative": s.Initiative} {
		if v != "" {
			q.Set(name, v)
		}
	}
	return q
}

// paged is which page of a list to give.
type paged struct {
	Page int `json:"page,omitempty" jsonschema:"which page, from 1: total says how many there are in all, 50 a page"`
}

func (p paged) set(q url.Values) url.Values {
	q.Set("page", strconv.Itoa(max(p.Page, 1)))
	q.Set("size", strconv.Itoa(pageSize))
	return q
}

type productInput struct {
	Product string `json:"product" jsonschema:"the product's ID, from list_products"`
}

type statusInput struct {
	productInput
	scope
}

type searchInput struct {
	productInput
	Query string `json:"query" jsonschema:"the text to look for"`
	paged
}

type listDocsInput struct {
	productInput
	Type string `json:"type" jsonschema:"area, feature, capability, rule, concept, entry, persona, problem, initiative, mechanism, component, archetype, gap, tradeoff or decision"`
	scope
	paged
}

type getDocInput struct {
	productInput
	Doc string `json:"doc" jsonschema:"the doc, as type:id, with its ID as the other tools give it, such as capability:sign-in or gap:billing/slow-invoices"`
}

type guideInput struct {
	Type string `json:"type,omitempty" jsonschema:"a doc type, such as capability, or one of Docqet's other words, such as stability. Leave it out for how to choose a type, and every word there is"`
}

// reads marks a tool that changes nothing.
func reads(title string) *sdk.ToolAnnotations {
	return &sdk.ToolAnnotations{Title: title, ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: new(false)}
}

func (h *Handler) addDocTools(s *sdk.Server) {
	sdk.AddTool(s, &sdk.Tool{Name: "list_products", Annotations: reads("List products"),
		Description: "List the products on this Docqet server, each with its projects. Every other tool needs a product's ID."}, h.listProducts)
	sdk.AddTool(s, &sdk.Tool{Name: "get_status", Annotations: reads("Get status"),
		Description: "Say how ready a product, or a part of it, is: its readiness and maturity as percentages, its exposure to gaps, how many docs it has, and the next steps that would raise its readiness most."}, h.getStatus)
	sdk.AddTool(s, &sdk.Tool{Name: "search_docs", Annotations: reads("Search docs"),
		Description: "Find docs by text in their ID, name, description or body. Use it when you don't know which doc says something."}, h.searchDocs)
	sdk.AddTool(s, &sdk.Tool{Name: "list_docs", Annotations: reads("List docs"),
		Description: "List a product's docs of one type, each with its name, description and what it's in, and its stability level and readiness where it has them."}, h.listDocs)
	sdk.AddTool(s, &sdk.Tool{Name: "get_doc", Annotations: reads("Get a doc"),
		Description: "Read one doc whole: what it says, the docs it links, and, for a part of the product, how ready it is and what's missing."}, h.getDoc)
	sdk.AddTool(s, &sdk.Tool{Name: "get_guide", Annotations: reads("Get the guide"),
		Description: "Read Docqet's guide on which type of doc to write and how to word each of its fields. Read it before helping someone word a doc."}, h.getGuide)
}

func (h *Handler) listProducts(ctx context.Context, req *sdk.CallToolRequest, _ struct{}) (*sdk.CallToolResult, any, error) {
	return h.list(ctx, req, []string{"products"}, paged{}.set(url.Values{}), func(p object) object {
		out := pick(p, "id", "name", "maturity")
		projects, _ := p["projects"].([]any)
		named := []object{}
		for _, x := range projects {
			if project, ok := x.(object); ok {
				named = append(named, pick(project, "id", "name", "indexedAt"))
			}
		}
		out["projects"] = named
		return out
	})
}

// list asks the API for a page of a list, and gives each item as shown has it.
func (h *Handler) list(ctx context.Context, req *sdk.CallToolRequest, parts []string, q url.Values, shown func(object) object) (*sdk.CallToolResult, any, error) {
	a, err := h.call(ctx, req, http.MethodGet, parts, q, nil)
	if err != nil {
		return nil, nil, err
	}
	all, err := read[[]object](a)
	if err != nil {
		return nil, nil, err
	}
	items := make([]object, len(all))
	for i, o := range all {
		items[i] = shown(o)
	}
	out := object{"items": items}
	if total, err := strconv.Atoi(a.header.Get("X-Total-Count")); err == nil {
		out["total"] = total
	}
	return result(out)
}

func (h *Handler) getStatus(ctx context.Context, req *sdk.CallToolRequest, in statusInput) (*sdk.CallToolResult, any, error) {
	a, err := h.call(ctx, req, http.MethodGet, []string{"products", in.Product, "status"}, in.query(), nil)
	if err != nil {
		return nil, nil, err
	}
	status, err := read[object](a)
	if err != nil {
		return nil, nil, err
	}
	out := pick(status, "maturity", "counts")
	if exposure, ok := status["exposure"].(object); ok {
		out["exposure"] = pick(exposure, "score", "band", "unacceptable")
	}
	if readiness, ok := status["readiness"].(object); ok {
		out["readiness"] = without(pick(readiness, "percent", "band", "levelsToGo", "outcomesUnmet", "atStake", "unmet", "drag", "started", "notStarted"), notForAssistants)
		steps, _ := readiness["steps"].([]any)
		next := []object{}
		for _, x := range steps[:min(len(steps), nextSteps)] {
			if step, ok := x.(object); ok {
				next = append(next, pick(step, "kind", "capability", "feature", "area", "from", "to", "gap", "decision", "readiness", "gain"))
			}
		}
		out["nextSteps"] = next
	}
	return result(out)
}

func (h *Handler) searchDocs(ctx context.Context, req *sdk.CallToolRequest, in searchInput) (*sdk.CallToolResult, any, error) {
	return h.list(ctx, req, []string{"products", in.Product, "search"}, in.set(url.Values{"q": {in.Query}}), func(o object) object { return o })
}

func (h *Handler) listDocs(ctx context.Context, req *sdk.CallToolRequest, in listDocsInput) (*sdk.CallToolResult, any, error) {
	plural, err := typeOf(in.Type)
	if err != nil {
		return nil, nil, err
	}
	return h.list(ctx, req, []string{"products", in.Product, plural}, in.set(in.query()), func(o object) object {
		out := pick(o, "id", "project", "name", "description", "kind", "stability", "area", "feature", "within", "personas", "on", "question", "impact", "likelihood", "reach", "maturity")
		if readiness, ok := o["readiness"].(object); ok {
			out["readiness"] = pick(readiness, "percent", "band")
		}
		if risk, ok := o["risk"].(object); ok && !empty(risk["verdict"]) {
			out["risk"] = pick(risk, "score", "verdict")
		}
		return out
	})
}

// typeOf is the API's name for every doc of type typ.
func typeOf(typ string) (string, error) {
	plural, ok := docTypes[typ]
	if !ok {
		return "", fmt.Errorf("%q isn't a doc type: it's one of %s", typ, strings.Join(slices.Sorted(maps.Keys(docTypes)), ", "))
	}
	return plural, nil
}

func (h *Handler) getDoc(ctx context.Context, req *sdk.CallToolRequest, in getDocInput) (*sdk.CallToolResult, any, error) {
	typ, id, ok := strings.Cut(in.Doc, ":")
	if !ok {
		return nil, nil, errors.New("doc is type:id, such as capability:sign-in")
	}
	plural, err := typeOf(typ)
	if err != nil {
		return nil, nil, err
	}
	// Where a product has several projects, an ID that's only its project's own
	// starts with the project's.
	parts := append([]string{"products", in.Product, plural}, strings.SplitN(id, "/", 2)...)
	a, err := h.call(ctx, req, http.MethodGet, parts, nil, nil)
	if err != nil {
		return nil, nil, err
	}
	doc, err := read[object](a)
	if err != nil {
		return nil, nil, err
	}
	return result(without(doc, notForAssistants))
}

func (h *Handler) getGuide(ctx context.Context, req *sdk.CallToolRequest, in guideInput) (*sdk.CallToolResult, any, error) {
	a, err := h.call(ctx, req, http.MethodGet, []string{"guide"}, nil, nil)
	if err != nil {
		return nil, nil, err
	}
	g, err := read[struct {
		Choosing any               `json:"choosing"`
		Terms    map[string]object `json:"terms"`
	}](a)
	if err != nil {
		return nil, nil, err
	}
	if in.Type != "" {
		term, ok := g.Terms[in.Type]
		if !ok {
			return nil, nil, fmt.Errorf("the guide has no %q: leave type out for every word it has", in.Type)
		}
		return result(without(term, nil))
	}
	words := map[string]any{}
	for id, term := range g.Terms {
		words[id] = term["summary"]
	}
	return result(object{"choosing": without(g.Choosing, nil), "words": words})
}
