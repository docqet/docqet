---
docqet: concept
id: mechanism
name: Mechanism
description: >-
  How something works across a whole project, such as deployment,
  authentication or tenant isolation, so you need the whole picture to change it
  safely.
confused-with:
  - concept: "concept:component"
    summary: >-
      one part of the code, relied on by the capabilities it lists. Something many capabilities share, such as the ledger, is still a component if it's one place in the code.
  - concept: "concept:feature"
    summary: >-
      a part of what the product offers, in the business's words. A mechanism is how part of the software works, in the code's.
  - term: "A convention or standard"
    summary: >-
      how code should be written. A mechanism is how something already works.
---

Hotel Bookings'
[deployment](../../examples/hotel-bookings/docqet/mechanisms/deployment.md)
is a mechanism: how a change gets from the main branch to the hotel's server,
and back off it again. Every capability Hotel Bookings has built is shipped by
it, so its gaps and the outcomes it meets are every one of theirs. Exalynt's
authentication is another. Expect a handful per repository.

It says how something works, not a convention or standard to follow. A
mechanism is one thing in the code, built once and relied on everywhere.

A mechanism is a technical doc, as a [component](component.md) is: it says how
part of the software is built, in the code's words, for the engineer or agent
about to change it. It follows what [how it's built](../areas/intent-as-code.md#how-its-built)
says of them all:

- **Only what the code can't say.** Leave out what a competent reader learns
  from the code in a few minutes, such as lists of endpoints, tables or
  functions. Most code has no doc.
- **No stability level, and no area.** One doc can serve capabilities at
  different levels, and it's written in the code's words.
- **One across projects by ID.** The same ID in several projects is
  contributions to one, as for a feature.

## What it applies to

- **Every [capability](capability.md) its project serves**, by default: the
  ones the project declares, other than drafts, and the ones its components
  list. It lists none itself, so a new capability is covered as soon as it's
  declared, and its technical gaps and the outcomes it meets show on each of
  them, under the hood.
- **Or every capability its [product](product.md)
  serves**, with `applies: product`: what every project in the product
  serves, worked out the same way. It's for something one project runs for
  all of them, such as authentication in an API gateway that every service
  sits behind. Exalynt's
  [authentication](../../examples/exalynt/api/docqet/mechanisms/authentication.md)
  applies to its product, since every app's requests go through it.

What it applies to is worked out, by the indexer for a project, and when
projects are combined for a product, since no one repository can see the
others.

## What it holds

- **The technical [gaps](gap.md), [tradeoffs](tradeoff.md) and
  [open decisions](open-decision.md) on it.** Each is a doc of its own that
  names it in `on`, and shows on every capability it applies to.
- **The outcomes it meets**, from the [stability rubric](rubric.md), for
  every capability it applies to. Each of them then shows the outcome as met,
  with evidence, and the mechanism's [evidence](evidence.md) is the proof.

## How it's written

A mechanism is a doc whose `docqet` is `mechanism`. Its frontmatter, in order, is `docqet`, `id`, `name`, `description`, `applies`,
`respects` and `meets`.

- **`applies`** says what it applies to: `project`, every capability its
  project serves, or `product`, every capability any project on its product
  serves. It's `project` when left out.
- **`respects`**, optional, lists the [constraints](constraint.md) how it's
  built keeps to, such as guests' data staying in one country.
- **No doc names its code.** A mechanism or component is found in the code by
  its `docqet:implements` [annotations](annotation.md), and a capability
  through the mechanisms that apply to it and the components that list it,
  since product docs never name their implementation. A mechanism names no
  capabilities either.
- **Its body** is usually how it works, including what's correct but would
  surprise whoever changes it, in whatever shape explains it best. It holds
  the how that capabilities, features and rules never say. A choice that
  gives something up is a technical [tradeoff](tradeoff.md) on it, which the
  body names rather than saying again.

[`deployment.md`](../../examples/hotel-bookings/docqet/mechanisms/deployment.md),
with the gap
[`migrations-only-go-forward`](../../examples/hotel-bookings/docqet/gaps/migrations-only-go-forward.md)
and the tradeoff
[`migrations-before-start`](../../examples/hotel-bookings/docqet/tradeoffs/migrations-before-start.md)
on it:

```markdown
---
docqet: mechanism
id: deployment
name: Deployment
description: >-
  How a change gets from the main branch to the hotel's server, and back off
  it again.
meets:
  - outcome:reliability/beta/undo-release
  - outcome:observability/alpha/see-errors
---

Every merge to `main` builds one container image, tagged with the commit, and
deploys it. Rolling back deploys the previous tag. Migrations run before the
new image starts, from `db/migrations/`, in filename order.
```

The deploy workflow points back at it, `# docqet:implements
mechanism:deployment` on its deploy job and `# docqet:verifies
mechanism:deployment` on its rollback job. That says where it is, where to
start reading, and is the evidence that it meets
`outcome:reliability/beta/undo-release`.
