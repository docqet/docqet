---
docqet: concept
id: state
name: State
description: >-
  What the [indexer](indexer.md) writes: a snapshot of a project at one commit,
  with everything declared and derived.
confused-with:
  - concept: "concept:doc"
    summary: >-
      what people write. The state is what's worked out from the docs, and nobody edits it by hand.
---

Everything Docqet shows is worked out from states, never from the repository
directly. `docqet` works it out, as the CLI or as the server, and the UI only
shows what `docqet` gives it. To show several projects together, `docqet`
reads each one's state and **combines** them: it takes each doc from the
project that declares it, adds what the others contribute, works out reverse
links again across them, and settles the findings only the whole product can,
as [product](product.md#combining) says. Showing only some projects combines
just what they declare and contribute to.

Some things are worked out only when the state is shown, since they depend on
other projects: which outcomes a capability meets with evidence,
[risk](risk.md), [maturity](maturity.md) and [readiness](readiness.md).
`docqet` works these out too, and the UI never does.

A state can be of a working tree, uncommitted changes included, or of a
commit. The server keeps each project's state at every commit applied to it,
which is the last of each push to its main branch unless someone sends more, so how anything changed is worked out by comparing them.

## How it's written

`docqet index` writes `.docqet/state.json`, one per project, beside its
`docqet.yaml`. It holds everything the UI needs, so showing several projects
together means reading each one's `state.json`.
[Hotel Bookings'](../../examples/hotel-bookings/.docqet/state.json),
with each list cut down to its keys:

```json
{
  "docqet": "0.17",
  "project": { "id": "hotel-bookings", "name": "Hotel Bookings" },
  "product": { "id": "hotel", "name": "Hotel" },
  "commit": "4f2c9e1",
  "branch": "main",
  "source": {
    "view": "https://github.com/docqet/docqet/blob/{commit}/examples/hotel-bookings/{path}#L{line}-L{end}",
    "raw": "https://raw.githubusercontent.com/docqet/docqet/{commit}/examples/hotel-bookings/{path}"
  },
  "indexedAt": "2026-11-18T15:04:00Z",
  "summary": {
    "capabilities": { "draft": 1, "prototype": 4, "alpha": 1, "beta": 2, "ga": 1 },
    "gaps": 4,
    "tradeoffs": 4,
    "decisions": 8,
    "findings": 5
  },
  "areas": [], "features": [], "personas": [], "problems": [], "initiatives": [],
  "capabilities": [], "rules": [], "concepts": [], "entries": [], "mechanisms": [],
  "components": [], "gaps": [], "tradeoffs": [], "decisions": [],
  "contributions": [], "elsewhere": [], "findings": []
}
```

## What's in it

- **Header**: the `project` (its ID and name), its `product` (ID and name)
  when `docqet.yaml` declares one, the commit indexed, the `branch` it was
  on, left out when HEAD was detached, as in most CI runs, and `source`, the
  URL templates its files can be read at, when `docqet.yaml` declares them.
- **No code is in it.** Evidence and a gap's or tradeoff's `places` say
  which file and lines, never what's written there, as
  [Annotation](annotation.md#what-the-indexer-records) says.
- **Every `file` is from the project's folder**, the one with its
  `docqet.yaml`, such as `docqet/concepts/bill.md`, not from
  the repository's root, so a project reads the same wherever it is.
- **`summary`**: how many areas, features, personas, problems and initiatives there
  are, capabilities per level with `draft` among them, how many rules, entries, gaps,
  tradeoffs, decisions, mechanisms, components and findings. This is the at-a-glance
  view.
- **`areas`**: each of the project's area docs, with its `features`, those
  that name it, worked out, and the `tradeoffs` and `decisions` on it. One
  that follows rules for its features also has `rules`, as references, which
  is left out when it follows none.
- **`features`**: each with its `area`, as a reference, or `null`, the
  problems it `solves`, each a `problem` reference with its `how`, or
  `null`, and its `through`, the capability references written, empty when
  none are, its `capabilities`, those that name it, worked out, and the
  `tradeoffs` and `decisions` on it.
- **`capabilities`**: each names its `feature`, as a reference, or `null`,
  the personas it's `usedBy`, as references, and lists the `gaps`,
  `tradeoffs` and `decisions` on it. Its `stability` can be
  `"draft"`. The problems it `solves`, those of its feature's claims that
  rely on it, and its `personas`, those of the problems it solves, are
  worked out. What it `uses` is split into its `concepts` and its `entries`.
- **`entries`**: each with what it `is`, a concept, and what it's `within`, or
  `null`, as references, its `parts`, the entries directly within it, and the
  `capabilities` that use it itself, both worked out.
  Each concept lists the `entries` that are one, worked out too.
- **`personas`**: each with its `name`, `role` and `title`, `role` and
  `title` as `null` where it has none, the problems that name them, the
  capabilities they use, those whose `usedBy` names them, the features
  those are in, the
  `initiatives` that name them, as references, and the `decisions` on them.
- **`problems`**: each with its ID, file, `name`, `description`, the
  `personas` it names, the capabilities that solve it, drafts
  among them, the `decisions` on it, and its body.
- **`rules`**: each with its ID, file, `name`, `kind`, as written, so a
  kind there isn't shows beside its finding, `description`, its `source` or
  `null`, its `references`, each a `name` and a `url` or `null`, in the order
  written, the `concepts` it uses, the capabilities, drafts aside, the
  mechanisms and the components that follow it, its evidence and its body.
  An area that follows it isn't listed: the area's own entry says so.
  Each capability, mechanism and component lists the `rules` it follows.
- **`initiatives`**: each with its ID, file, `name`, `description`, the
  `personas` it names, the capabilities that list it, the features those are
  in, and its body. Each capability lists its `initiatives`, as references.
- **One list per doc type**: each entry has its ID, file, name,
  description, and links, in both directions, its type's other frontmatter
  fields, and its `body` as Markdown, exactly as written, or `""` with none.
  Its own `id` is bare, as its frontmatter has it. Its links, in both
  directions, are references, `<type>:<id>`. Links it declares keep the
  order it wrote them in. Links worked out have no order of their own, and
  readers show them by name.
- **Fields are named in camel case**, as the rest of `state.json` is:
  `confused-with` is `confusedWith`. A field the doc leaves out is there
  anyway, as `[]` for a list and `null` otherwise, such as a rule's `source` or
  a persona's `image`. Each `confusedWith` is its `concept` or `term`, the
  other `null`, and `summary`.
- **`mechanisms`** and **`components`**: each with its ID, file, name,
  `description`, `capabilities`, `meets`, the `gaps`, `tradeoffs` and
  `decisions` on it, its `evidence`, and its body. A component's
  `capabilities` are as it lists them. A mechanism also has `applies`, and
  its `capabilities` are worked out: every capability the project declares,
  other than drafts, then every one its components list that isn't already
  there. For one that applies to its product, that's only this project's
  part, since the indexer can't see the others: combining adds the rest.
- **Evidence**: each rule's, capability's, mechanism's and component's entry
  also has `evidence`, with `verifies` and `implements` lists of each place's
  `file`, `line` and `end`, as [annotation](annotation.md) describes. Both
  are empty when it has none. A rule's place also has `scope`, the references
  its annotation says it's evidence for, left out when it names none.
- **The gaps, tradeoffs and decisions on a doc** are worked out from the
  `on` of each, by ID, since the docs they're on never list them.
- **`gaps`**: each gap doc, with its ID, file, `name`, `description`,
  `kind`, the references it's `on` and `affects`, as written, its `impact`,
  `likelihood` and `reach`, its `places`, where `docqet:gap` annotations mark
  it, in the same shape as evidence, and its body.
- **`tradeoffs`**: each tradeoff doc, with its ID, file, `name`,
  `description`, `kind`, `on`, the outcomes it `affects`, `benefit`, or
  `null` where it has none, `drawback`, its `places`, from `docqet:tradeoff`
  annotations, and its body.
- **`decisions`**: each decision doc, with its ID, file, `name`, `kind`,
  `on`, `question`, `affects`, its `impact`, `likelihood` and `reach`, each
  `null` when it isn't rated, and its body.
- **`contributions`**: each [contribution](contribution.md) the project
  writes, with its `file`, the capability it's `to`, as a reference, and its
  `body`.
- **`elsewhere`**: the evidence for product docs another project declares,
  from this project's annotations, when it's part of a product: each a
  capability or rule `ref` and its `evidence`. Combining adds it
  to the doc, labelled with this project.
- **`findings`**: everything the indexer found wrong (see
  [finding](finding.md)), each with its `type`, `subject`, `file`,
  `capabilities` and `message`, and the `target` a `defined-elsewhere` names.
- **`rubric`**: [the stability rubric](rubric.md) the project was
  indexed against, so the UI can show it beside each capability. It's the
  YAML's `kinds`, and its `qualities`, each with its `levels` as a list in
  level order. Each level has its `level`, `summary` as `null` where it has
  none, and its `outcomes`, `implementation` and `overengineering`, each a
  list, empty where it has none. Each outcome has its reference,
  `outcome:<quality>/<level>/<id>`, as its ID, its `level`, `name`, `expectation`, `until`
  as `null` where it has none, `from` as `follows` for the one worked out
  from the rules a capability follows and `null` for the
  rest, and its own `implementation` and
  `overengineering`. Every example in either is its `text` and `kinds`, with
  `kinds` empty where it isn't tagged.
