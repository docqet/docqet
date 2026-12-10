package http

import "github.com/docqet/docqet/internal/state"

// The resources the UI, and any other tool or agent, reads about a product:
// each doc put together across the product's projects, with the figures
// derive works out for it, so a reader works nothing out itself. Every doc's
// ID is one across the product, gaps', tradeoffs' and decisions' too. A list
// that can name docs of several types, such as what a gap is on, names them
// by reference.
//
// Every product route is under /api/v1/products/{product}, and takes
// ?project=a,b, to show only some of its projects, and ?initiative=, to show
// only what's part of one, or, as any or none, of any or of none. Every list is a bare JSON array, paged with
// ?page= and ?size=, with Link and X-Total-Count headers.
//
//	GET /guide                                      GuideResource, the same for every product
//	GET /products                                   []ProductResource
//	GET /products/{product}                         ProductResource
//	GET /products/{product}/status?for=             StatusResource
//	GET /products/{product}/projects                []ProductProjectResource
//	GET /products/{product}/rubric                  state.Rubric
//	GET /products/{product}/areas                   []AreaResource
//	GET /products/{product}/areas/{id}              AreaResource
//	GET /products/{product}/features                []FeatureResource
//	GET /products/{product}/features/{id}           FeatureResource
//	GET /products/{product}/capabilities?stability=&for=        []CapabilityResource
//	GET /products/{product}/capabilities/{id}                   CapabilityResource
//	GET /products/{product}/rules                               []RuleResource
//	GET /products/{product}/rules/{id}                          RuleResource
//	GET /products/{product}/concepts                            []ConceptResource
//	GET /products/{product}/concepts/{id}                       ConceptResource
//	GET /products/{product}/personas                []PersonaResource
//	GET /products/{product}/personas/{id}           PersonaResource
//	GET /products/{product}/problems                []ProblemResource
//	GET /products/{product}/problems/{id}           ProblemResource
//	GET /products/{product}/constraints             []ConstraintResource
//	GET /products/{product}/constraints/{id}        ConstraintResource
//	GET /products/{product}/initiatives             []InitiativeResource
//	GET /products/{product}/initiatives/{id}        InitiativeResource
//	GET /products/{product}/mechanisms              []TechnicalResource
//	GET /products/{product}/mechanisms/{id}         TechnicalResource
//	GET /products/{product}/components              []TechnicalResource
//	GET /products/{product}/components/{id}         TechnicalResource
//	GET /products/{product}/archetypes              []ArchetypeResource
//	GET /products/{product}/archetypes/{id}         ArchetypeResource
//	GET /products/{product}/gaps?for=&impact=&sort=risk         []GapResource
//	GET /products/{product}/gaps/{id}                           GapResource
//	GET /products/{product}/tradeoffs                           []TradeoffResource
//	GET /products/{product}/tradeoffs/{id}                      TradeoffResource
//	GET /products/{product}/decisions                           []DecisionResource
//	GET /products/{product}/decisions/{id}                      DecisionResource
//	GET /products/{product}/findings                []FindingResource
//	GET /products/{product}/search?q=               []SearchResultResource
//
// ?for= is a reference, such as persona:front-desk-clerk, to a project,
// persona, problem, constraint, initiative, area, feature or capability, as
// the CLI's --for, or
// several separated by commas, for the capabilities they all
// share: a list or status then counts only those capabilities, and a gap's
// Within says what it puts at stake there.

// MaturityResource is a maturity: a whole percentage, what its capabilities
// earn of their levels, Declared, what it would be with every outcome their
// levels expect met, and the level its band is named for (prototype, alpha,
// beta or ga). Null where there's none.
type MaturityResource struct {
	Percent  int    `json:"percent"`
	Declared int    `json:"declared"`
	Band     string `json:"band"`
}

// ExposureResource is aggregated risk: what the gaps and rated decisions open
// on some capabilities put at stake together. Score is on risk's scale,
// unrounded, and null with nothing started. Band is the verdict it falls in:
// acceptable, tolerable or unacceptable.
type ExposureResource struct {
	Score        *float64            `json:"score"`
	Capabilities int                 `json:"capabilities"`
	Band         *string             `json:"band"`
	Unacceptable bool                `json:"unacceptable"`
	ExposedTo    []ExposedToResource `json:"exposedTo"`
}

// ExposedToResource is what one started capability is exposed to: every gap
// and rated decision open on it, riskiest first; Share, the share of what it
// earns they put at stake together, 0 to 1, led by the riskiest; Score, that
// share on risk's scale, unrounded; and Declared, what its level declares,
// which is what it weighs among others in exposure.
type ExposedToResource struct {
	Capability string           `json:"capability"`
	Open       []OpenOnResource `json:"open"`
	Share      float64          `json:"share"`
	Score      float64          `json:"score"`
	Declared   float64          `json:"declared"`
}

// OpenOnResource is one gap, by ID, or rated decision on a capability, the
// other null, with its score, unrounded, the same wherever it shows.
type OpenOnResource struct {
	Gap      *string           `json:"gap"`
	Decision *DecisionResource `json:"decision"`
	Score    float64           `json:"score"`
}

// RiskSummaryResource is what's at stake across some gaps: the highest score
// and its verdict, null with no gaps, and how many fall in each verdict
// (unacceptable, tolerable, acceptable).
type RiskSummaryResource struct {
	Score   *int           `json:"score"`
	Verdict *string        `json:"verdict"`
	Counts  map[string]int `json:"counts"`
	// Gaps is each gap, riskiest first, with its score there.
	Gaps []ScoredGapResource `json:"gaps"`
}

// ScoredGapResource is a gap's score among some capabilities: whether it
// shows on any of them, and its score and verdict there, its risk's where
// it shows on a started one, 0 where it doesn't.
type ScoredGapResource struct {
	Gap     string `json:"gap"`
	Shows   bool   `json:"shows"`
	Score   int    `json:"score"`
	Verdict string `json:"verdict"`
}

// DecisionSpreadResource is how some open decisions spread across the
// verdicts: how many rated ones fall in each (unacceptable, tolerable,
// acceptable), each by its score where it shows on a started one of them,
// and how many aren't rated, which have no risk.
type DecisionSpreadResource struct {
	Counts  map[string]int `json:"counts"`
	Unrated int            `json:"unrated"`
}

// ReadinessResource is how ready people can rely on some capabilities being,
// with its steps: what would raise it, one thing at a time, most
// first, and its parts: where it could rise, one level below what it's of,
// by how far, most first. Percent is
// rounded and Band is Unready, Partial, Viable or Ready, both null with
// nothing started. Maturity is the plain average of what each capability
// earns, unrounded, and Declared the plain average of what their levels
// declare. What's missing from 100% comes in three parts, in points,
// unrounded, null with nothing started, adding up to 100 less readiness:
// LevelsToGo, what their levels don't yet declare; OutcomesUnmet, what the
// outcomes left unmet cost; and AtStake, what the gaps and rated decisions
// put at stake of what they earn. Unmet is how many of the outcomes their
// levels expect are left unmet, by the level that first expects each. Drag is
// what drags it down most, null with nothing missing. Decisions is how the
// open decisions on them spread across
// the verdicts. Started is how many it's worked out from, and NotStarted the
// drafts, which never count.
type ReadinessResource struct {
	Percent       *int                   `json:"percent"`
	Band          *string                `json:"band"`
	Maturity      *float64               `json:"maturity"`
	Declared      *float64               `json:"declared"`
	LevelsToGo    *float64               `json:"levelsToGo"`
	OutcomesUnmet *float64               `json:"outcomesUnmet"`
	AtStake       *float64               `json:"atStake"`
	Unmet         UnmetCountResource     `json:"unmet"`
	Drag          *DragResource          `json:"drag"`
	Exposure      ExposureResource       `json:"exposure"`
	Levels        []string               `json:"levels"`
	Gaps          RiskSummaryResource    `json:"gaps"`
	Decisions     DecisionSpreadResource `json:"decisions"`
	Started       int                    `json:"started"`
	NotStarted    []string               `json:"notStarted"`
	Steps         []StepResource         `json:"steps"`
	Parts         []PartResource         `json:"parts"`
}

// UnmetCountResource is how many of the outcomes some capabilities' levels expect
// the gaps and open decisions on them leave unmet, each capability's counted,
// by the level that first expects each outcome.
type UnmetCountResource struct {
	Prototype int `json:"prototype"`
	Alpha     int `json:"alpha"`
	Beta      int `json:"beta"`
	GA        int `json:"ga"`
}

// DragResource is what drags a readiness down most: Part, the largest of its
// three parts (levels-to-go, outcomes-unmet or at-stake), Points, its size,
// unrounded, and within it what would give back most on its own, by ID, the
// others null: for levels to go the Capability that would give back most at
// GA, and otherwise the Gap or Decision. GivesBack is the readiness it would
// give back, unrounded. Capability, Gap and Decision are all null when
// nothing in the part would give anything back.
type DragResource struct {
	Part       string  `json:"part"`
	Points     float64 `json:"points"`
	Capability *string `json:"capability"`
	Gap        *string `json:"gap"`
	Decision   *string `json:"decision"`
	GivesBack  float64 `json:"givesBack"`
}

// PartResource is somewhere a readiness could rise: an area, feature or
// capability (Kind area, feature or capability, with Area, Feature or
// Capability), or one step (gap, decision or promotion). Capabilities is
// those counted in it. Steps is what would raise readiness there, most
// first, each kind rolled up into one step: an area's or a feature's gaps
// closed together, its decisions answered together and its capabilities
// promoted together, where there's more than one of a kind.
type PartResource struct {
	Kind         string         `json:"kind"`
	Area         *string        `json:"area"`
	Feature      *string        `json:"feature"`
	Capability   *string        `json:"capability"`
	Capabilities []string       `json:"capabilities"`
	Steps        []StepResource `json:"steps"`
}

// StepResource is something that would raise a readiness: promoting
// a capability to its next level (Kind promote, with Capability, From and
// To), promoting every capability in a feature (promote-feature, with
// Feature) or an area (promote-area, with Area) to its next level,
// closing a
// gap (close, with Gap) or answering a rated decision (answer, with
// Decision), or closing or answering several of a feature's or an area's
// at once (close-several or answer-several, with Feature or Area, and
// Steps, each of them on its own; null for the others). Capabilities is
// where it changes something among those
// counted: for a promotion of several, those promoted. Readiness, Maturity and Exposure are what they'd be after
// it, unrounded, and Gain how much readiness it adds. Band is the quarter
// readiness would move into, null when it stays in the same one.
type StepResource struct {
	Kind         string            `json:"kind"`
	Capability   *string           `json:"capability"`
	From         *string           `json:"from"`
	To           *string           `json:"to"`
	Feature      *string           `json:"feature"`
	Area         *string           `json:"area"`
	Gap          *string           `json:"gap"`
	Decision     *DecisionResource `json:"decision"`
	Steps        []StepResource    `json:"steps"`
	Capabilities []string          `json:"capabilities"`
	Readiness    float64           `json:"readiness"`
	Maturity     float64           `json:"maturity"`
	Exposure     float64           `json:"exposure"`
	Gain         float64           `json:"gain"`
	Band         *string           `json:"band"`
}

// DecisionResource is an open decision, with what it affects and its risk,
// scored on each capability the docs it's on cover: null when it isn't
// rated. Impact, Likelihood and Reach rate what its answer could change, all
// null when it isn't rated. Its description is always "": its question says
// what it is.
type DecisionResource struct {
	DocResource
	Kind       string             `json:"kind"` // product or technical
	On         []string           `json:"on"`   // references
	Question   string             `json:"question"`
	Affects    []string           `json:"affects"`
	Impact     *string            `json:"impact"`
	Likelihood *string            `json:"likelihood"`
	Reach      *string            `json:"reach"`
	Risk       *RiskResource      `json:"risk"`
	Affected   []AffectedResource `json:"affected"`
}

// ReferenceResource is a document or clause a constraint comes from. URL is
// where to read it, always an http or https link, or null for a document
// with none.
type ReferenceResource struct {
	Name string  `json:"name"`
	URL  *string `json:"url"`
}

// ConfusionResource is what a concept is easily mistaken for.
type ConfusionResource struct {
	Concept *string `json:"concept"`
	Term    *string `json:"term"`
	Summary string  `json:"summary"`
}

// WrittenResource is what one project writes about a doc: its declaration,
// or another project's contribution to a capability, which has only a body.
type WrittenResource struct {
	Project      string              `json:"project"`
	File         string              `json:"file"`
	Name         string              `json:"name"`
	Description  string              `json:"description"`
	Body         string              `json:"body"`
	Role         *string             `json:"role,omitempty"`
	Title        *string             `json:"title,omitempty"`
	ConfusedWith []ConfusionResource `json:"confusedWith,omitempty"`
}

// PlaceResource is where an annotation is, in which project's files: the
// lines of what it's on, Line to End, never their text.
type PlaceResource struct {
	Project string `json:"project"`
	File    string `json:"file"`
	Line    int    `json:"line"`
	End     int    `json:"end"`
}

// EvidenceResource is the places that implement or verify a doc.
type EvidenceResource struct {
	Implements []PlaceResource `json:"implements"`
	Verifies   []PlaceResource `json:"verifies"`
}

// DocResource is what every doc has: what its declaration says, its
// declaring project, and what's written about it, the declaration first, then
// each other project's contribution.
type DocResource struct {
	ID          string            `json:"id"`
	Project     string            `json:"project"`
	File        string            `json:"file"`
	Name        string            `json:"name"`
	Description string            `json:"description"`
	Body        string            `json:"body"`
	From        []WrittenResource `json:"from"`
}

// ProductProjectResource is one of a product's projects, from its state,
// with its maturity as if it were shown alone: a plain average over the
// capabilities it declares or takes part in.
type ProductProjectResource struct {
	ID        string            `json:"id"`
	Name      string            `json:"name"`
	Product   state.Ident       `json:"product"`
	Commit    string            `json:"commit"`
	Branch    string            `json:"branch"`
	Source    *SourceResource   `json:"source"`
	IndexedAt string            `json:"indexedAt"`
	Maturity  *MaturityResource `json:"maturity"`
}

// SourceResource is where a project's files can be read at its commit: URL
// templates, as its docqet.yaml declares them.
type SourceResource struct {
	View *string `json:"view"`
	Raw  *string `json:"raw"`
}

// ProductResource is a product: its projects, and the maturity of what's
// showing.
type ProductResource struct {
	ID       string                   `json:"id"`
	Name     string                   `json:"name"`
	Projects []ProductProjectResource `json:"projects"`
	Maturity *MaturityResource        `json:"maturity"`
}

// CountsResource is how many of each there are, showing.
type CountsResource struct {
	Areas        int            `json:"areas"`
	Features     int            `json:"features"`
	Capabilities map[string]int `json:"capabilities"` // by level: draft, prototype, alpha, beta, ga
	Rules        int            `json:"rules"`
	Concepts     int            `json:"concepts"`
	Personas     int            `json:"personas"`
	Problems     int            `json:"problems"`
	Constraints  int            `json:"constraints"`
	Initiatives  int            `json:"initiatives"`
	Mechanisms   int            `json:"mechanisms"`
	Components   int            `json:"components"`
	Archetypes   int            `json:"archetypes"`
	Gaps         int            `json:"gaps"`
	Tradeoffs    int            `json:"tradeoffs"`
	Decisions    int            `json:"decisions"`
	Findings     int            `json:"findings"`
}

// StatusResource is the product at a glance, or what serves a ?for=:
// maturity (of every capability showing, or with ?for= of those it names,
// a plain average over them), readiness and exposure, every gap's risk there, and counts,
// which are always the product's, as shown, whatever ?for= names.
type StatusResource struct {
	Maturity  *MaturityResource   `json:"maturity"`
	Readiness ReadinessResource   `json:"readiness"`
	Exposure  ExposureResource    `json:"exposure"`
	Risk      RiskSummaryResource `json:"risk"`
	Counts    CountsResource      `json:"counts"`
}

// AreaResource is an area, with the maturity, readiness and exposure of
// every capability in its features, each a plain average over them.
type AreaResource struct {
	DocResource
	Features     []string          `json:"features"`
	Capabilities []string          `json:"capabilities"`
	Tradeoffs    []string          `json:"tradeoffs"`
	Decisions    []string          `json:"decisions"`
	Maturity     *MaturityResource `json:"maturity"`
	Readiness    ReadinessResource `json:"readiness"`
	Exposure     ExposureResource  `json:"exposure"`
}

// FeatureResource is a feature, with the area it names, its capabilities, by
// name, and figures.
type FeatureResource struct {
	DocResource
	Area         *string           `json:"area"`
	Solves       []ClaimResource   `json:"solves"`
	Capabilities []string          `json:"capabilities"`
	Tradeoffs    []string          `json:"tradeoffs"`
	Decisions    []string          `json:"decisions"`
	Maturity     *MaturityResource `json:"maturity"`
	Readiness    ReadinessResource `json:"readiness"`
	Exposure     ExposureResource  `json:"exposure"`
}

// ClaimResource is a problem a feature solves, by ID, with how, if it says,
// and the capabilities it's through, by ID, none when it's all of them.
type ClaimResource struct {
	Problem string   `json:"problem"`
	How     *string  `json:"how"`
	Through []string `json:"through"`
}

// SolutionResource is a feature solving a problem, by ID, with how, if it
// says.
type SolutionResource struct {
	Feature string  `json:"feature"`
	How     *string `json:"how"`
}

// TechnicalGapResource is a gap on a mechanism or component a capability is
// built on.
type TechnicalGapResource struct {
	Gap string `json:"gap"`
	On  string `json:"on"` // mechanism:<id> or component:<id>
}

// OpenResource is what's open on a capability: its open decisions, its own
// gaps, and the gaps on what it's built on.
type OpenResource struct {
	Decisions []DecisionResource     `json:"decisions"`
	Gaps      []string               `json:"gaps"`
	Technical []TechnicalGapResource `json:"technical"`
}

// OutcomeStandingResource is how a capability stands on one of the rubric's
// expected outcomes: not-expected, gap, tradeoff, open, evidence or trust,
// with what says so. For an outcome worked out from the rules and
// constraints the capability follows, Unheld is each one a gap says doesn't
// hold, and Gaps every gap among them; it's empty for any other.
type OutcomeStandingResource struct {
	Outcome   string             `json:"outcome"`
	Standing  string             `json:"standing"`
	Gaps      []string           `json:"gaps"`
	Tradeoffs []string           `json:"tradeoffs"`
	Decisions []DecisionResource `json:"decisions"`
	By        []string           `json:"by"` // the mechanisms and components that meet it
	Unheld    []UnheldResource   `json:"unheld"`
}

// UnheldResource is a rule or constraint, by reference, that a capability
// follows, and the gaps, by ID, that say it doesn't hold yet.
type UnheldResource struct {
	Ref  string   `json:"ref"`
	Gaps []string `json:"gaps"`
}

// CapabilityResource is a capability, with its figures, what's open on it,
// and how it stands on each rule it follows and each expected outcome.
type CapabilityResource struct {
	DocResource
	Solves      []string         `json:"solves"`   // those of its feature's claims that rely on it
	Personas    []string         `json:"personas"` // those of the problems it solves, whom it serves
	UsedBy      []string         `json:"usedBy"`   // the personas who use it, as declared
	Initiatives []string         `json:"initiatives"`
	Stability   string           `json:"stability"` // its level, or draft
	Feature     *string          `json:"feature"`
	Rules       []string         `json:"rules"`
	Constraints []string         `json:"constraints"`
	Concepts    []string         `json:"concepts"`
	Gaps        []string         `json:"gaps"`
	Tradeoffs   []string         `json:"tradeoffs"`
	Decisions   []string         `json:"decisions"`
	BuiltBy     []string         `json:"builtBy"`
	Archetypes  []string         `json:"archetypes"` // of the components that list it
	Evidence    EvidenceResource `json:"evidence"`

	Readiness ReadinessResource `json:"readiness"`
	Exposure  ExposureResource  `json:"exposure"`
	// Risk is across its gaps, its own and those of what it's built on.
	Risk RiskSummaryResource `json:"risk"`
	Open OpenResource        `json:"open"`
	// RuleStandings is how it stands on each rule it follows: gap, evidence
	// or trust, by the rule's ID. ConstraintStandings is the same for each
	// constraint it follows, by the constraint's ID.
	RuleStandings       map[string]string         `json:"ruleStandings"`
	ConstraintStandings map[string]string         `json:"constraintStandings"`
	Outcomes            []OutcomeStandingResource `json:"outcomes"`
}

// RuleResource is a rule, with how each capability that follows it stands
// on it.
type RuleResource struct {
	DocResource
	Kind         *RuleKindResource `json:"kind"` // null for a kind there isn't
	Capabilities []string          `json:"capabilities"`
	Concepts     []string          `json:"concepts"`
	Respects     []string          `json:"respects"`
	Gaps         []string          `json:"gaps"`
	Evidence     EvidenceResource  `json:"evidence"`
	Standings    map[string]string `json:"standings"` // by capability ID
}

// RuleKindResource is a kind of rule, as state.RuleKinds has it, so a
// reader shows its name and description without a list of its own.
type RuleKindResource struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
}

// ConceptResource is a concept.
type ConceptResource struct {
	DocResource
	Capabilities []string `json:"capabilities"`
	Rules        []string `json:"rules"`
}

// PersonaResource is a persona, with the figures of the capabilities they use.
type PersonaResource struct {
	DocResource
	Role         *string           `json:"role"`
	Title        *string           `json:"title"`
	Image        *string           `json:"image"`
	Problems     []string          `json:"problems"`
	Capabilities []string          `json:"capabilities"` // those they use
	Features     []string          `json:"features"`     // those their capabilities are in
	Initiatives  []string          `json:"initiatives"`
	Decisions    []string          `json:"decisions"`
	Maturity     *MaturityResource `json:"maturity"`
	Readiness    ReadinessResource `json:"readiness"`
	Exposure     ExposureResource  `json:"exposure"`
}

// ProblemResource is a problem, with the figures of the capabilities that
// solve it.
type ProblemResource struct {
	DocResource
	Personas     []string           `json:"personas"`
	Features     []SolutionResource `json:"features"`
	Capabilities []string           `json:"capabilities"`
	Decisions    []string           `json:"decisions"`
	// Constraints are those it's subject to, each with what, solving it,
	// keeps to it: none means no part of its solution says it does.
	Constraints []ConstraintOnResource `json:"constraints"`
	Maturity    *MaturityResource      `json:"maturity"`
	Readiness   ReadinessResource      `json:"readiness"`
	Exposure    ExposureResource       `json:"exposure"`
}

// ConstraintOnResource is a constraint a problem is subject to, and what
// solving the problem keeps to it: the capabilities that follow it, and the
// rules, mechanisms and components that respect it.
type ConstraintOnResource struct {
	Constraint string   `json:"constraint"`
	KeptBy     []string `json:"keptBy"`
	// Unaddressed is true when nothing solving the problem keeps to it.
	Unaddressed bool `json:"unaddressed"`
}

// ConstraintResource is a constraint: a rule that comes from outside. It has
// what keeps to it, how each capability that follows it stands on it, and
// the figures of every capability it bears on.
type ConstraintResource struct {
	DocResource
	Source     *string             `json:"source"`
	References []ReferenceResource `json:"references"`
	Problems   []string            `json:"problems"`
	// Followers is the capabilities that follow it, by ID, and Standings how
	// each stands on it, as a rule's do.
	Followers []string          `json:"followers"`
	Standings map[string]string `json:"standings"`
	// RespectedBy is the rules, mechanisms and components that respect it,
	// as references; Rules and Mechanisms are those among it, by ID.
	RespectedBy []string         `json:"respectedBy"`
	Gaps        []string         `json:"gaps"` // those that affect it
	Decisions   []string         `json:"decisions"`
	Evidence    EvidenceResource `json:"evidence"`
	Rules       []string         `json:"rules"`
	Mechanisms  []string         `json:"mechanisms"`
	// Capabilities is every capability it bears on: those that follow it,
	// follow a rule respecting it, or are built on a mechanism or component
	// respecting it.
	Capabilities []string          `json:"capabilities"`
	Maturity     *MaturityResource `json:"maturity"`
	Readiness    ReadinessResource `json:"readiness"`
	Exposure     ExposureResource  `json:"exposure"`
}

// InitiativeResource is an initiative, with the figures of its
// capabilities.
type InitiativeResource struct {
	DocResource
	Capabilities []string          `json:"capabilities"`
	Features     []string          `json:"features"`
	Personas     []string          `json:"personas"`
	Maturity     *MaturityResource `json:"maturity"`
	Readiness    ReadinessResource `json:"readiness"`
	Exposure     ExposureResource  `json:"exposure"`
}

// TechnicalResource is a mechanism or a component, with what's at stake in
// its gaps.
type TechnicalResource struct {
	DocResource
	Kind     string   `json:"kind"`     // mechanism or component
	Applies  string   `json:"applies"`  // project or product
	Respects []string `json:"respects"` // a mechanism's constraints
	// Within, Is and Archetype are a component's: the bigger component it's
	// within, the archetype it says it is, and the one it is, its own or
	// else its bigger component's. Each is an ID or null. Parts are the
	// components within it.
	Within       *string             `json:"within"`
	Is           *string             `json:"is"`
	Archetype    *string             `json:"archetype"`
	Parts        []string            `json:"parts"`
	Capabilities []string            `json:"capabilities"`
	Meets        []string            `json:"meets"`
	Gaps         []string            `json:"gaps"`
	Tradeoffs    []string            `json:"tradeoffs"`
	Decisions    []string            `json:"decisions"`
	Evidence     EvidenceResource    `json:"evidence"`
	Risk         RiskSummaryResource `json:"risk"`
}

// ArchetypeResource is an archetype, with the components that are it and the
// capabilities they serve.
type ArchetypeResource struct {
	DocResource
	Components   []string `json:"components"`
	Capabilities []string `json:"capabilities"`
}

// FactorsResource is each rating's factor in a risk, and what they multiply
// to, on 0 to 100, unrounded.
type FactorsResource struct {
	Impact     float64 `json:"impact"`
	Likelihood float64 `json:"likelihood"`
	Reach      float64 `json:"reach"`
	Score      float64 `json:"score"`
}

// RiskResource is what's at stake in leaving a gap, or a rated decision,
// open: what it could do, from its ratings alone, the same wherever it
// shows. On is every capability it counts on, by ID, and Started how many of
// them are started, the only ones that count toward exposure.
type RiskResource struct {
	Score   int             `json:"score"`
	Verdict string          `json:"verdict"`
	Factors FactorsResource `json:"factors"`
	On      []string        `json:"on"`
	Started int             `json:"started"`
}

// AffectedResource is one thing a gap, tradeoff or decision affects: an
// expected outcome (with its quality), a rule or a constraint, by Kind, by
// reference.
type AffectedResource struct {
	Kind    string  `json:"kind"`
	Ref     string  `json:"ref"`
	Quality *string `json:"quality,omitempty"`
}

// GapResource is a gap, with its risk and what it affects.
type GapResource struct {
	DocResource
	Kind       string             `json:"kind"` // product or technical
	On         []string           `json:"on"`   // references
	Affects    []string           `json:"affects"`
	Impact     string             `json:"impact"`
	Likelihood string             `json:"likelihood"`
	Reach      string             `json:"reach"`
	Places     []PlaceResource    `json:"places"`
	Risk       RiskResource       `json:"risk"`
	Affected   []AffectedResource `json:"affected"`
	// Unmet is every expected outcome it leaves unmet, on each capability
	// it counts on whose level expects it.
	Unmet []UnmetResource `json:"unmet"`
	// Within is its score among the capabilities ?for= names, on a list read
	// with one, and null otherwise.
	Within *ScoredGapResource `json:"within"`
}

// UnmetResource is an expected outcome a gap leaves unmet on a capability,
// by ID, and Through, for one worked out from the rules and constraints the
// capability follows, which of them the gap says don't hold there.
type UnmetResource struct {
	Capability string   `json:"capability"`
	Outcome    string   `json:"outcome"`
	Through    []string `json:"through"`
}

// TradeoffResource is a tradeoff, with what it affects.
type TradeoffResource struct {
	DocResource
	Kind     string             `json:"kind"` // product or technical
	On       []string           `json:"on"`   // references
	Affects  []string           `json:"affects"`
	Benefit  *string            `json:"benefit"`
	Drawback string             `json:"drawback"`
	Places   []PlaceResource    `json:"places"`
	Affected []AffectedResource `json:"affected"`
}

// FindingResource is something wrong in the docs, as state's findings are,
// with combining's added.
type FindingResource struct {
	Type         string   `json:"type"`
	Subject      string   `json:"subject"`
	Capabilities []string `json:"capabilities"`
	Message      string   `json:"message"`
	// Target is the doc a defined-elsewhere names, declared in no project
	// showing.
	Target   string `json:"target,omitempty"`
	File     string `json:"file,omitempty"`
	Line     int    `json:"line,omitempty"`
	Advisory bool   `json:"advisory"` // shown, but never failing a check
}

// SearchResultResource is a doc that matches a search, best first: its kind
// (project, or a doc's type), ID and name, and where it matched.
type SearchResultResource struct {
	Kind        string `json:"kind"`
	ID          string `json:"id"`
	Name        string `json:"name"`
	Description string `json:"description"`
	// Match is where it matched: name, description or body.
	Match string `json:"match"`
}
