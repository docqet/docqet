# UI

How Docqet shows things. The UI gets everything from `docqet`'s API and works
nothing out itself: the server combines a product's projects and works out
maturity, readiness and risk, as described below. It's built into the binary,
and `docqet serve` serves it. It answers, at a
glance: what the software can do, who it serves and how far along it is for
each of them, how stable each capability is, the rules each follows, and what
the gaps are. Each rule a capability, mechanism or component follows says
whether it holds, and shows the code and tests that point at it.

The UI shows a product's projects together, as the server put them together.
One Docqet server serves one client, so every project it shows belongs to
that client, and everyone signed in sees all of it. When the server has
sign-in set up and a read answers 401, because the browser's token ran out,
the UI signs in again and comes back to the page. See
[Docqet's parts](../docs/parts.md#docqet).

## Running the UI

The dev server passes `/api` on to a running Docqet server, so start one and
give it something to show first:

```sh
make run                                      # the server, on localhost:8090, or make build in Docker
make examples                                 # load the examples into it, or make apply for Docqet itself
cd ui && npm install && npm run dev
DOCQET_API=http://localhost:8080 npm run dev  # or over another server
```

### How it's laid out

A bar across the top says where you are and finds anything: the product and
its scope, search, the stability rubric, and the guide to Docqet's words and what to write. A nav down the side
picks which question you're asking. The overview, the map and findings
span everything, so they come first, under no heading. Then the problem, why
the software exists, then the solution in two parts: the product, what it
does, and the technical side, how it's built. The product's links end with a
heading of their own, Language, over its concepts and, where it has any, the
entries that are examples of them. Each other heading says which
question it answers, so reading down goes from why to what to how: its
"why", "what" or "how", underlined with dots, opens what that space holds
and how it links to the others. The links carry no counts. Last come the
risks: gaps, decisions and tradeoffs. Each is product or technical, as its
kind says, and can be on docs in the problem or either part of the
solution, so they're under neither part but a heading of their own. It
answers no one question, so the word Risks itself, underlined with dots,
opens what they are. Each page shows every kind, and filters by it as
`&kind=product` or `&kind=technical`.

| Group     | Section     | Answers                                                                                                                                                                                                                | Address            |
| --------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
|           | Overview    | How is it doing? Readiness, maturity and exposure for the whole product, then the same by project, area and persona, every step that would raise it, and its exposure: gaps and decisions by verdict, and the riskiest | `/`                |
|           | Map         | How does it fit together? Areas, features and capabilities on a canvas, with their personas                                                                                                                            | `/map`             |
|           | Findings    | Mistakes in the docs, such as a doc declared twice, then advice that never fails a check                                                                                                                               | `/findings`        |
| Problem   | Personas    | Who it serves, how ready it is for each, and the step that would raise that most                                                                                                                                       | `/personas`        |
| Problem   | Problems    | Why it exists: the problems it answers, who has each, how ready the answer is and its next step, with those nothing addresses yet shown as unaddressed                                                                 | `/problems`        |
| Product   | Features    | What can it do? Areas, features and capabilities as a tree                                                                                                                                                             | `/features`        |
| Product   | Initiatives | Bodies of work, such as the MVP, how ready each is, and the step that would raise that most                                                                                                                            | `/initiatives`     |
| Product   | Rules       | What it must always or never do: the product rules, how many capabilities keep to each, and its known gaps                                                                                                             | `/rules`           |
| Language  | Concepts    | The product's words: its concepts, and what each means                                                                                                                                                                 | `/concepts`        |
| Language  | Entries     | The known things its concepts name, such as each topic or payment method, under what kind of thing each is and what it's within. A prototype, there only when the product has entries                                  | `/entries`         |
| Technical | Rules       | What must always be true of how it's built: the technical rules, laid out as the product's are, with how many mechanisms and components keep to each                                                                   | `/technical-rules` |
| Technical | Mechanisms  | How it works across a whole project or product, worst gap first                                                                                                                                                        | `/mechanisms`      |
| Technical | Components  | The parts of the code and what relies on each, worst gap first                                                                                                                                                         | `/components`      |
| Risks     | Gaps        | Every open gap, product or technical, to search, filter and order by any part of its risk                                                                                                                              | `/gaps`            |
| Risks     | Decisions   | Every open decision, product or technical, on any doc it's on, to search, filter and order by any part of its risk                                                                                                     | `/decisions`       |
| Risks     | Tradeoffs   | Every tradeoff, product or technical: what was chosen on purpose, to search, filter by kind and by whether its benefit is written down, and group by what it's on                                                      | `/tradeoffs`       |

Every area, feature, capability, persona, problem, initiative, concept, entry, rule,
mechanism, component, gap, open decision and tradeoff has a page of its own, such as
`/capabilities/deposits`: a header saying what it is and how it's doing, then
tabs, each answering one question about it, kept in the address as
`?tab=left`. A gap's, tradeoff's or decision's page is addressed by its ID,
as any doc's is, such as `/decisions/who-goes-first`. Components,
mechanisms, gaps and tradeoffs are each project's own, so in a product their
IDs carry their project, as `hotel-billing/ledger`, and so do their
addresses, a segment each, as `/components/hotel-billing/ledger`; a
standalone project's are bare, as `/components/ledger`. Each page has one
address, the same however it's reached. A card on a page links to the
tab or page that says more.
Every doc page is laid out the same way, in three layers. First the thing
itself: across the top, a trail that starts at its section in the nav and
goes down through where it sits, such as Features › an area › a feature for
a capability; under it its name, with its kind's icon before it rather than
a label over it, so the kind isn't read as one more step of the trail, the
icon saying what the kind means on hover; and under the name its sentence,
large, the first thing read after the name. A capability's level is a mark
beside its name, with how many of the outcomes it expects are met, linking
to its Stability tab. A rule from outside, such as a law, says where it
comes from, with the documents it cites, under its sentence.
At the top of the rail, the first level with the name, are at most three
cards, chosen for its kind, stacked; where there's no rail beside the tabs,
they're a row under the sentence. A page with a readiness, a capability's
included, has Readiness, saying how far along its capabilities are in words
("8 capabilities: 6 Prototype, 2 not started"), Next step, the step that
would raise it most, drawn as a step is, and Biggest risk, the riskiest gap
or rated decision open on its capabilities by risk score, drawn as a risk
is. A problem nothing addresses says Unaddressed in place of its readiness.
A gap or decision has its Risk and what it Holds back, the strictest level
waiting on it, the same whoever looks at it. A mechanism or component has
the strictest level relying on it and its biggest risk; a rule
how many things keep to it and its biggest risk among its known
gaps. A concept, an entry and a tradeoff have none.
Nothing not started is ever shown as fine.
Then, under the cards and always in sight, a rail of what it's related to
across the hierarchy, as links, its groups always in the side nav's order,
so where one sits says which space it's in: why (personas,
problems), what (areas, features, capabilities, concepts, entries), how
(mechanisms, components), work (initiatives), then risks (gaps,
decisions, tradeoffs). A group with nothing in it isn't shown, and a long
one shows five, then "+N more". Where it sits is the trail's, so the rail
doesn't repeat it. Each group folds open and shut from its heading. How
strong a relation is decides how it starts and where its rows go, strongest
first: one this doc declares, then one the other doc declares, then one
through a single doc between them, such as a capability's personas, through
its feature's problems, then one gathered from every capability under it,
such as an area's personas. A group worked out through other docs (the last
two) starts folded once it's longer than five, since it's the weakest and
usually the longest; every other group starts open. Nothing remembers a
fold: each page starts from this. Groups keep the nav's order whatever their
strength, and within a group that mixes strengths, the weaker rows come
after the stronger. The rail reaches at least as far down as the tabs beside
it, and a long one stops at the bottom of the window and scrolls inside
rather than making the page scroll, unless the tabs are taller still. A
rail taller than what's beside it never pushes the tabs down: they sit the
same gap under the description whichever tab is open.
Last, its tabs. The first is always About: what it is, its fields and body,
or that nothing more is written than its name and sentence. A body is
Markdown as GitHub shows it, a ```mermaid block drawn as its diagram. An
image, diagram, code block or table fits the column, and opens large in an
overlay, from a button on it or, for an image or diagram, a click, where a
picture fits the window or, clicked, shows at its own size. One
with two headings or more has Contents: a small button at its top right,
which stays in sight as the page scrolls, its edge filling as the reader
gets through the headings. It sits beside the text where there's room, and
over the ends of the lines, mostly see-through, where there isn't. It opens
the headings over the body, nested as written: each a link to its place,
which becomes the address, the one being read marked, and a section's
headings folded under it until it's reached or opened. A long outline can be
filtered, and is never taller than the window. A heading gone to, from
Contents or a link in the body, glows briefly in the accent once it's
scrolled to, so the eye finds where the page landed. A page lands
on About unless that's all it would say, and then on the tab after it.
Then the tabs listing what's under it, its steps, its gaps and its open
decisions, each a tab of its own, in that order. The gaps and decisions tabs are their
list pages pared down: each one's risk and what it is, riskiest first,
filtered only by risk, claim and kind, since what they're on is the page's
own. Then, on a
page with a readiness, last, Exposure: each gap and rated decision behind
it, riskiest first, with its risk, on the same scale as exposure, and the
capability it weighs most on. A gap's, an open decision's and a
tradeoff's page has the same three layers: About, with its body, then its
risk, for a gap or decision its Readiness, and its evidence, where the code
marks it. Readiness lists the outcomes it leaves unmet, then what closing or
answering it would add to each readiness it changes, from each capability
it's on up to the product, since how much depends on whose readiness is in
view. Its trail is its list, such as Gaps,
and the docs it's on, one or more, are the rail's first
group, On. A tab is named for what it holds, as a noun: a kind's plural,
such as Problems, Capabilities or Tradeoffs, or a facet, such as Risk or
Stability, never a phrase for the relation, such as "Their problems" or
"Followed by". The same kind has the same tab name on every page, and how
it's related to this doc is the note under the tab's heading. A tab of
where the code implements, verifies or marks a doc is Evidence, on every
page, a gap's and a tradeoff's included.
Nothing in the header is repeated in the rail or a tab.

What goes on a tab and what goes in the rail follows one rule: a tab
breaks the doc down, and the rail shows what's beside it. A tab is the
doc's own content (About, its risk, its stability, its evidence, its steps)
or what its cards are made of: the capabilities its readiness
comes from, the gaps and decisions its exposure comes from, the gaps a
rule's known gaps count, a component's or an entry's parts, the entries an
initiative uses or a concept names, a gap's or
decision's readiness. So each card opens the tab that says more. A doc with no readiness, such
as a concept, entry, rule, mechanism or component, also has its reach
as a tab: what uses it, follows it or relies on it.
Everything else it's linked to is in the rail, as names that link, each
with at most a small mark of how it stands, such as a capability's level,
and never a figure. A list whose rows need a figure to mean anything, such
as readiness, risk or how each solves it, belongs on a tab, and a rail group
that grows long is still a rail group, five then "+N more". Each kind of
doc is in one place on a page, a tab or a rail group, never both and never
split between them.
Every tooltip is MUI's, never a native title.
Every link opens in the same tab, so back returns, and the product, the
projects and the initiative showing ride along in the address.
How the reader got to a page is theirs, not the address's: every page's
header ends its trail's line with the journey, the last pages they came
through, each a link back to it as they left it, with its tab. Going back
to one cuts the journey there, so it never comes full circle. A change
within a page, such as its tab or a filter, isn't a step, and a page opened
afresh, in a new tab or from a link, has none.

Every list page is laid out the same way too, as is every list or table
on a doc page's tab. First its title, a sentence saying what it answers
and in what order, and three cards, each with the same job on every page:
how the whole set stands, as a spread across its standing (readiness,
risk, stability, or whatever the page is about) whose parts each open
that filter; the one to look at first, by name; and a count of what needs
attention, such as what nothing addresses yet, opening its filter. Then a
toolbar: a search, an Order by menu, whose groupings sit under a heading,
and filters whose menus say how many each choice leaves, with Clear all;
the search, the order, each filter and the page are in the address. Then
the rows, in one card, grouped under shaded bands when the order groups
them, 25 to a page; a group carried over from the page before says it
continues. A page is a table where people compare rows on the same
figures, its columns in the side nav's order: the name, then where or
whose it is, then its standing, then, for what has a readiness, the step
that would raise it most; exposure has a column only on a capability's
row, beside its level, and a technical doc's risk one of its own; then
counts of its gaps and decisions, then plain counts. A list of what has a
readiness shows no maturity or exposure beside it: they're the parts its
popover explains. Personas, problems, initiatives, entries, features,
mechanisms, components and gaps are tables. It's a list where people
read each row's words, each row in the same slots: a mark at the left
that matches the order, its name with any tags, its own words in two
lines at most, a quiet line saying what it's on, and at most one figure
at the right. Open decisions, tradeoffs, findings, concepts, entries,
rules and steps are lists. A kind's list on a doc page's tab has
the same columns, filters and orders as its own list page, less what the
page already says. Capabilities are one table wherever they're listed,
the Features page's: on a tab, least ready first, or under the feature
each is in (not on a feature's own page, where they're all in it), under
each level, or under each band of exposure. A feature's band there counts
only the rows under it, since they're often only some of its
capabilities; on an area's page, where they're all of them, it shows the
feature's readiness too. Entries are one list too, on their own page and on
an entry's, a concept's and an initiative's tabs, under what kind of thing each
is, then what it's within, less whichever the page already says; an
initiative's says which of its capabilities use each. What follows a
rule is listed under how each holds to it, not held yet first, and can be
filtered by that. An area's rules are one list too, a row for each started
feature on each rule, under how it's held, under each rule or under each
feature, never a column for each feature, since there can be any number. An
Evidence tab lists places in the code the same way on every page, under
whether they verify or implement the doc, or, on a rule where any say what
they're for, under what that is, each place once however many it's for. A click anywhere on a row opens its page, or
on a doc's page or the overview peeks at it, unless it's
on something of its own in the row, such as a link or a mark that opens
a popover. `src/components/list/` draws all of it.

Feedback, a prototype, is there only when the server says it takes any.
`src/components/feedback/data.tsx` reads all of it once, for its list, its
pages, its peeks and the Feedback tab on each doc it's about, and sends what
the team changes, then reads it again. A group of it has no page, only a peek.

A toast at the top right says what a change did when its result leaves the
reader's sight, such as closing feedback, or it was to several things at once,
and offers to undo it or, for what users were shown, take it back. One that
wasn't saved always says so, and stays until it's dismissed or something is
saved. Changes go through `src/components/useSaving.ts`, and
`src/components/toasts/` draws them.

Scope narrows the whole product: by initiative (everything, what's part
of any, what's in none, or one), and to some areas, features, personas and
projects. It floats at the top right of every page, attached to the edge,
listing each part that's on with a × to take it off, and folds to one line
(remembered in the browser; folded to start with on a phone). Page headers,
and the map's own overlays, keep clear of it. Clicking it opens a panel
from that edge: one search across every part, what's in scope now, then a
section per part that folds open and shut, each offering only what's
within the parts above it (projects hold areas, areas hold features;
initiatives and personas need something in the features left) and saying
how many it hides and why. Areas start with none ticked, which is
everything, since ticking every one still leaves out the features in no
area. A change that leaves something below outside
its parent takes it out and says so, as does opening an address that
does. Every page shows only what's in all of it, every number counts only
that, and the address says which:
`?scope=<initiative-id>` (or `any`, `none`), `&areas=`, `&features=` and
`&personas=`, comma lists. Switching product clears it. An area's,
feature's, persona's or initiative's page has "Scope to this" in its
header, and says "In scope" once it's the only one of its kind chosen. Wherever a capability or persona is shown, tags name the
initiatives it's part of, and a feature, area, rule, concept, mechanism,
component or gap shows those of its capabilities.

Every page respects the scope, not just its numbers, and
`scopeRelation` in `src/scope.ts` says how each one relates to it: most are
narrowed; Personas and Initiatives list only those chosen while that kind
is in the scope, and the floating scope says how to see them all; the
rubric and the guide are the same whatever's in scope, so the floating scope fades its
parts and says so. The server leaves out whatever they leave
nothing of, the mechanisms and components nothing left in relies on, their
gaps and tradeoffs, and the findings about docs that went, so a list never
shows a row the scope rules out. Initiatives are always read, so the scope
can offer each, but the Initiatives page, search and the tags name only those the scope leaves something of: through
one initiative, only it. A doc's page the scope rules out says so, and links
to the same page with no scope, or, for another initiative, to looking
through it.

The scope says what's in a list; grouping says how it's arranged. Gaps and
Decisions can be ordered by the area, feature, initiative or persona each
is for, under "What it's for" in their Order by menu, so "every open gap,
per persona" needs no scope at all.

On the map, clicking something opens a small peek beside the canvas, the
same whatever's showing. Every peek, there or over a doc's page, reads the
same way for every kind: who or what it is, and where it sits, such as a
capability's feature and area, under its name, how it relates, its sentence,
where it stands (for what has a readiness, as its page's header says it: its
readiness, the step that would raise it most and its biggest risk; for a
capability, its readiness, level and exposure side by side; or what says
most for its kind, such as a gap's risk, whose popover works it out), three
figures for what it's most related to, each opening its section, then a
section for each kind of thing it's related to, folding open and shut: the
first five, what most wants attention first (riskiest gaps and decisions,
least ready features and capabilities, what doesn't hold yet), then "See
all" on its page. The first section is open to begin with, and the peek
remembers which you open and close for each kind. "Color by" chooses what the canvas is colored by, one at a time:
Readiness (each capability's, feature's and area's readiness, with rows
tinted by its quarter), Maturity (each capability's level, and each
feature's and area's maturity, with rows tinted by level) or Exposure (what
the open gaps on each put at stake, with rows tinted by its band). Each
shows only its own marks, at the right of each card and row, and a
capability's peek picks out the one showing; clicking another of its three
colors the map by that. A persona's readiness always shows on their card. What the map is
colored by and where the cards sit are this browser's own, for each product.

On a doc's page, the same peek opens for whatever another doc's link names,
anywhere on the page: in Related, in a tab, in a step or in a popover. The
overview peeks the same way, at any area, persona, gap, decision or other
doc a row, step or chip on it names; a project's row still moves, since a
project has no doc. Each
is a window over the whole app, the bar and side nav included: a title bar
with its kind, minimize, maximize and close, dragged by
the bar (double-click maximizes), and a corner to size it from. Several can
be open, up to eight, each new one a step down and left of the one in front; clicking one
brings it to the front, and minimized ones wait as tabs along the bottom.
Each grows out of the link that opened it, settles away as it closes, shrinks
into the tray and glides to and from filling the window, and doesn't move at
all for whoever asks their system for less motion.
It heads with how what it shows relates
to the page, such as "This capability follows it · not held yet", then
where it stands, as on the map: readiness, the next step and the biggest
risk for what has a readiness, a capability's level and exposure beside its
readiness, and what says most for the rest, such as a gap's risk or how
many things hold to a rule. A link on the page opens another; a link in one
opens another beside it, headed with the path it was reached by, up to the one it came from, such
as "Deposits › No double booking", and with how it relates to that one. Esc closes the one in front.
Open page, Ctrl/⌘-click and middle-click go to the page, as does the
trail. A `?peek=<kind>:<id>` for each in the address keeps them open across
a reload, and back closes them. On a phone only the one in front shows, as
a sheet across the bottom.

### Several projects

- **Products**: the UI shows one product at a time, the projects whose
  `docqet.yaml` names the same product. The product's name in the top bar
  opens a list of every product to switch to, then the product's projects to
  tick, some or all of them. Everything then covers
  only those, and `?product=<id>&project=<id>,<id>` in the address says which
  are showing. With no product named, it's the first, and with no projects
  named, all of its projects are.
- **Declared once**: every doc is declared in one project. With several
  showing, a doc's page names the project that declares it at the end of its
  trail, and a gap on a capability names its project. Another project adds
  to a capability with a contribution, a body and nothing else: on the
  capability's About tab, each contribution is a column beside the
  declaration's body, headed by its project. A doc declared in two projects
  is a finding, a duplicate ID, shown as a warning under its header.
- **Seeing them**: each search result says which projects write it. On the
  map, each area is one region holding its features, whichever projects
  write them, and features in no area, with capabilities in no feature,
  share a region of their own.
- **Maturity**: the server works it out, for one project or several, the
  same way. With several showing, its popover lists each project's.

### Readiness, maturity and exposure

Three questions about the same capabilities, each worked out by the server.
Readiness is the headline wherever something is made of capabilities.
Maturity and exposure are what it's worked out from, and its levers:
promoting raises maturity, closing a gap or answering a decision gives back
the outcomes it left unmet, and, where it's rated, lowers exposure. Each shows in its own right only where the question is its
own: maturity where the work is planned, exposure where risk is triaged.
Everywhere else they're parts of how readiness adds up, in its popover. A single capability has no
maturity: it shows its declared level beside its own exposure.

- **Maturity** is how far along the work is, for planning: the plain average
  of what capabilities earn, drafts left out, in one of four bands. Each
  earns its level's score, Prototype 15, Alpha 35, Beta 60 or GA 100, less
  each unmet outcome's share of what's left. Each capability counts once, at
  the level its declaration gives it, whichever projects contribute to it,
  and every maturity comes from capabilities, never from its parts' figures:
  a feature's from its own, an area's from those in its features, and a
  project's, or everything showing, from every started one. It shows in its own
  right on the map's Maturity coloring, on the Features list's area and
  feature bands, and on the overview, in its header and beside readiness in
  its breakdowns by project, area and persona.
- **Readiness** is how ready people can rely on it being, as a
  recommendation: 100% less what's missing, in three parts, each in points
  and averaged across the started capabilities: short of GA, outcomes
  the gaps and open decisions leave unmet, and what the rated ones put at
  stake of what each earns. Its popover shows how it adds up, as a bar under
  maturity's bracket, every part its own segment, readiness included: what
  it keeps solid, what takes away from it hatched in its own color (outcomes
  unmet in maturity's band, leaning one way, at stake in exposure's, leaning
  the other), and short of GA left as empty track, since it isn't lost, just
  not claimed yet. Stripes are kept for what takes away, and an empty
  outline for what isn't counted, as drafts and unrated decisions are in the
  spreads. Then a
  key of the three, each as the percentage it takes off, to a tenth where
  it isn't whole, so they add up to what's missing and no part the bar draws
  reads as nothing. It's a percentage in one of four quarters, Unready, Partial, Viable and
  Ready, drawn as a pie, never a ring, which is maturity's. Drafts are listed
  apart, as not started, and never count. It leads wherever something is
  made of capabilities, on its page, in its list, in its peek and on the
  overview, each time with the step that would raise it most. A problem's is
  the readiness of its answer: a problem is addressed or unaddressed, never
  "solved", since what addresses it may be far from ready.
- **Exposure** is what the gaps and rated decisions still open put at
  stake: each capability's share led by its riskiest, averaged weighed by
  what each level declares, so risk counts for more on more stable work. It shows in its own right beside a capability's level, on the
  map's Exposure coloring, on the overview, in its header and its
  breakdowns, and on every page's Exposure tab, last.
- **Stability spread** is how many capabilities are at each level, as a
  short bar split by how many there are of each, in each level's color, with
  no number, and drafts as an empty outline, since they aren't counted. It
  goes wherever maturity does, since maturity is worked out
  from it, and wherever capabilities are counted together. Its popover counts
  each level.
- **Risk spread** is how several gaps fall across the verdicts, as a short
  bar split by how many there are of each, with no number, since no one score
  stands for them all. Open decisions not yet rated are an empty outline at
  its end. Its popover counts each verdict and names the riskiest few. A single gap shows its own score, and its popover how it's worked out.

Readiness's, maturity's and exposure's popovers share one layout, in
`src/components/popovers/FigureParts.tsx`: what the figure is of, as a tag
with its kind's icon and name; the figure, its band and which capabilities
it counts; what the band means, then what the concept is; how it adds up;
what it's made of, in a panel of its own, its rows shared from
`MadeOfRows.tsx` (readiness's capabilities by level, the outcomes left unmet
by the level that first expects each, its gaps and its open decisions;
maturity's capabilities and unmet outcomes; exposure's gaps and open
decisions, its riskiest gap or decision closing how it adds up instead, as
what sets its band), each row only with something to
count and the panel only with a row; the
next step, the one that would lift it most, drawn as a small step row, in the figure's own
measure, with a link to all its steps; and a link to the figure's page in the guide,
on how it's worked out. A popover is a tooltip, which the keyboard can't move
into, so its links are only shortcuts to what's reachable elsewhere, and in
one that opens on hover only, where the pointer passes through, they're
plain text.

### How things are shown

Every doc shows what it is apart from its body, the same way everywhere: first
what it is, from its frontmatter, then its body, the Markdown its authors
wrote. On its page both are its first tab, About, since they're the doc
itself, and the tab is there even when it has neither, saying so.

Each of Docqet's words, where it labels something, opens its summary on
hover, with the mark of what it names, such as a problem's, before its
name, wherever that has one, and a link to its page in the guide. Each stability level, maturity, readiness and impact opens a popover
saying what it means for that thing. In lists, a capability's stability is
just its mark. What the words, levels, bands, verdicts and ratings mean
comes from Docqet's guide, which the server serves at `/api/v1/guide` and
the app reads once as it starts (`src/guide.ts`); the numbers, colors and
order of the figures are the app's own. The guide, from the top bar, swaps
the side nav for its own: back to the product, where choosing starts
(`/guide`), then each of the guide's groups, which folds open to its words.
Each word has its own page, `/guide/<id>`, laid out as a doc's page is:
where it sits as the trail, its mark, name and summary as the heading, and
beside its tabs a rail of the words around it (what it's part of, its parts,
the doc types a group includes, and what to see also). Its first tab,
Meaning, says what more it means, with an example, its values, and how it's
worked out if it's a figure. A doc type adds Choosing, Writing and
Revisiting tabs (`&tab=choosing`), each in sections, with each field and
each flowchart on a card of its own. A value is a heading on its word's page,
`/guide/<id>#<id>-<value>`. The old `/glossary` and `/guide?tab=` addresses
go to the word's page.

Where the software differs from what's intended shows where it's declared,
and wherever it matters, with one mark per kind everywhere: gaps, open
decisions and tradeoffs.

- **Gaps** are listed one line each, by name, grouped by impact, worst first,
  with the milder impacts folded, each naming every doc it's on. A gap's
  page has its name, the docs it's on, cards for its risk and what it holds
  back, a Readiness tab with the outcomes it leaves unmet and what closing it
  would add to each readiness it changes, and its risk profile, on a tab of
  its own: its risk, its
  score out of 100 and how that's worked out from
  its impact, likelihood, reach and stability, whether it breaks a claim
  and why, and its score on each capability it's on. Then its links: what
  it threatens (the personas behind what it's on), the
  rules and expected outcomes it affects, what it shows on, and where the
  code marks it.
- **Steps** are what would make something more ready, by how much
  each would raise its readiness, most first: promoting a capability,
  closing a gap or answering a rated open decision. Every page, list row and
  tile shows the most one would add and how many more there are, and never
  says anything is done. What's open is the open decisions and the gaps,
  and nothing else: missing evidence is never open. Steps have no page of
  their own: the whole product's are on the overview, and each doc's on its
  Steps tab. A step rolling up several, such as a feature's gaps, opens
  under itself into them, one level down, each still adding what it adds
  to that page's readiness, and where a step is, its part or what its gap
  or decision is on, links to that doc. A gap or decision on several docs
  counts them by kind instead, such as "30 capabilities", rather than
  listing them.
- **The Gaps page** is a table showing
  each one's risk, which opens how it's worked out, its impact, likelihood,
  reach, its kind, and whether it breaks a claim. Impact, likelihood and reach are tags, each
  value in its color, the same in the table, the filters and their popovers. Each of those is a filter, with counts given
  the others, and the gaps can be ordered by risk or grouped by any of them,
  or by what they're on, riskiest first within each, one on several docs
  under each. All of it is in the address.
- **Open decisions** each have a page: its name, the docs it's on, its
  question, its risk profile as a gap's when it's rated, or that
  it isn't rated, never that it carries no risk; what it holds back, and on
  its Readiness tab the expected outcomes it leaves open and how much
  answering it would add to each readiness it changes. Wherever a
  decision is named, its name or question opens that page.
- **Tradeoffs** are listed by what they're on, with no risk, since each is
  chosen: on the pages of what they're on, each line opening in place, and
  all together on the Tradeoffs page, to search, narrow by kind and by
  whether its benefit is written down, and group by kind or by what it's
  for. A
  tradeoff's page shows its benefit beside its drawback, above its tabs,
  or that no benefit is written down, the expected outcomes it falls short
  of on purpose, and where the code marks it.
- **Drafts** are placeholders for ideas, marked Draft with none of the
  stability mark's four squares filled, in muted text. They count toward no
  maturity or readiness.
- **The stability rubric** is one page, from the side nav, under Risks: a
  grid of its qualities, a row each, by its levels, a column each, every
  cell listing the outcomes that level first expects of that quality, or
  "Nothing new" with how much the level asks. It reads as a reference, the
  same for every project. Links on it peek, as on a doc's page: a
  quality's name opens its peek, and each outcome its own, ringed in the
  grid while a peek shows it. A level's head (`?level=beta`) shades the
  levels it includes and says over the grid what it means and how many
  outcomes it adds and keeps. The Capability filter, a searchable menu
  like the lists' filters, picks a capability (`?capability=room-booking`)
  to mark where it stands on every outcome and shade the levels its own
  includes; the peeks then say how each relates to it.
- **The rubric's peeks** are for reading, so they leave out the status,
  the figures and "Open page" that other peeks have: a quality's says why
  it matters, then each level in the open, headed by its name and small stability mark, with how much it asks and its
  outcomes as rows with their icon, one line each, cut short with the whole
  name in a tooltip, or that level's examples where it adds none; an outcome's, how meeting it might look and what may be
  overengineering, in the open under its sentence, with the kinds of
  software each may suit, then what meets it. A quality's or outcome's own address, `/qualities/<id>` or
  `/outcomes/<quality>/<level>/<id>`, opens the rubric with its peek. In
  the rail, what a tradeoff falls short of is its outcomes, each with its level after it, and a broken link where it
  breaks a claim.
- **A capability's Stability tab** shows only where it stands against its
  own level. It marks each outcome not met (a gap affects it), not met by
  choice (a tradeoff affects it), open (a decision affects it), met with
  evidence (a mechanism or component the capability is built on meets it),
  or met on its level's word. They come in groups, each headed by the level
  it's for: those not met first, then those met, then what the next level
  would add, each an open circle since nothing claims it yet. Each outcome
  peeks, as any doc named there does, and "See it on the rubric" opens the
  rubric with the capability chosen.

`npm run build` writes the UI to `dist/`, which `go build` embeds in the
binary, so `docqet serve` serves it beside the API it reads.
