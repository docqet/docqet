---
docqet: concept
id: product
name: Software product
description: >-
  The end result of one or more pieces of software working together to
  accomplish a high-level goal: a web app, a mobile app and the API behind
  them, or the services behind one app.
confused-with:
  - concept: "concept:project"
    summary: >-
      one source of state, such as a repository or a package in one. A product is one or more of them.
  - concept: "concept:area"
    summary: >-
      a part of the product that groups features. A product's projects can each have features in the same area.
  - concept: "concept:doc"
    summary: >-
      the docs that say what a product does, in the business's words, rather than how its projects build it.
  - concept: "concept:mechanism"
    summary: >-
      how something works across a whole project, as a technical doc says. A product is a set of projects, not a design.
---

Each piece is a [project](project.md), which says which product it's part of
in its `docqet.yaml`, and Docqet shows a product's projects together, as one
picture. It's called "product", for short.

The hotel's booking app and its billing service are two projects in one
product, Hotel. Shown together, Front desk is one feature, declared by Hotel
Bookings, with check-in and check-out, and Hotel Billing's
[contribution](contribution.md) to check-out: settling the bill.

- **It's what gets combined.** Docqet puts a product's projects together: each
  product doc as the one project that declares it wrote it, with what the
  others contribute. Projects in different products are never combined, since
  they're different products and the same ID can mean different things in
  each, a project's own included: two products can each have a project `ui`.
- **One is shown at a time.** You choose a product, then which of its
  projects to show. Showing only some of them works out maturity and readiness
  from what those projects say, as for any set of projects. The rules they
  follow show too, wherever they're declared, and stand as they do in the
  whole product: with every project's evidence, and any gap that says one of
  their capabilities doesn't hold one yet.
- **A project without one is its own.** A project whose `docqet.yaml` names
  no product is a product of one project, named after it.
- **It isn't a repository either.** Its projects can be in one repository or
  many, as Hotel's are in two.
- **It's declared by its projects, not on its own.** There's no product file:
  the product is every project that names its ID. Adding a project to a
  product, or moving one to another, changes only that project's
  `docqet.yaml`.
- **A [mechanism](mechanism.md) can apply across it**, to every capability
  its projects serve, when one project runs something for all of them, such as
  an API gateway's authentication.
- **It has no stability level.** Its maturity and readiness are worked out
  from everything its projects show, as if they were one project.

## How it's written

[`docqet.yaml`](../../examples/hotel-bookings/docqet.yaml) names the
product beside the project:

```yaml
project:
  id: hotel-bookings
  name: Hotel Bookings
product:
  id: hotel
  name: Hotel
```

- **`id`** is lowercase, with hyphens, and the same in every project in the
  product. Projects with the same product `id` are shown together and their
  docs combined.
- **`name`** is what people see, named for the product: Hotel, not Hotel
  Bookings. Every project in the product should give the same one; readers
  use the first project's.

Each project's [state](state.md) repeats it in its
header.

## Combining

Each project's `state.json` is indexed from its own repository, so it only
knows its own docs. Showing several projects of one product together
**combines** their states:

1. **Settle the findings across the product**, which only the product can
   decide, as [below](#settling-findings).
2. Take each product doc from the project that declares it, and add what the
   other projects contribute to it, as [below](#declared-once).
3. Keep each project's components, mechanisms, gaps and tradeoffs apart, as
   [below](#technical-docs-are-each-projects-own).
4. Give each mechanism that applies to its product every capability the
   product's projects serve: each project's declared capabilities, other
   than drafts, and the ones its components list.
5. Work out the reverse links again across everything, such as a feature's
   capabilities, and which problems each capability solves through the
   features of any project. Readers then work out [maturity](maturity.md),
   [readiness](readiness.md) and [risk](risk.md) from all of it.

## Declared once

Each product doc, of every type, is **declared** in exactly one project of
the product: its areas, features, capabilities, rules, concepts, entries, personas,
problems, initiatives, archetypes and decisions. Its ID is the
product's, so any project links to it by ID without declaring it again.

- **The declaring project says what it is**: its name, description, links,
  body and, for a capability, its stability level. Changing what a doc means
  is a change to the declaring project.
- **Another project contributes to a capability** with a
  [contribution](contribution.md): a body saying its part, with no name,
  description, links or level of its own. Readers show the declaration first,
  then each contribution, labelled with its project.
- **A project annotates any product doc it builds**, declared here or not.
  Its `docqet:implements` and `docqet:verifies` for a capability or rule
  another project declares become that doc's evidence, labelled
  with the project.
- **A part that falls short is a [gap](gap.md).** A capability has one
  level, the product's promise. A project whose part doesn't meet it yet
  writes a gap on the capability, in its own repository, rather than a lower
  level.
- **Two declarations are an error.** A doc declared in two projects is a
  `duplicate-id` [finding](finding.md) in each of them, and readers show the
  first project's by ID until one of them is deleted or made a contribution.

## Technical docs are each project's own

Components, mechanisms, gaps and tradeoffs say how one project builds
something, so their IDs are the project's own: Hotel Bookings and Hotel
Billing can each have a `component:api`, and they're two components.

- **Their links resolve in their own project.** A component's `within`, a
  gap's `on` a component, and a decision's `on` or `affects` a technical doc
  all mean that project's doc. A gap or tradeoff can still be `on` any
  product doc, such as another project's capability.
- **Combined, each is named with its project**, as
  `component:hotel-billing/ledger`. The CLI shows this project's own without
  the prefix, and the UI's address for one is
  `/components/hotel-billing/ledger`.
- **A mechanism with `applies: product`** still applies to every capability
  of the product.
- **A project of no product** names them by their bare IDs, as always.

## Settling findings

A project's own [check](finding.md) can't tell whether a link to a doc it
doesn't declare is declared by another project of the product. It raises an
advisory `defined-elsewhere` for each such link and annotation, and passes.
Nor can it tell whether another project's capability or area follows a product
rule none of its own do, so it raises an advisory `followed-elsewhere` for each.
`docqet check --product` reads the product's other projects from the
[server](state.md), and settles them:

- **A `defined-elsewhere` whose doc another project declares is dropped.**
  One no project declares becomes an `unknown-id`, and so does a
  contribution to a capability no project declares.
- **A doc declared in two projects** is a `duplicate-id` in each.
- **A `followed-elsewhere` whose rule another project's capability or area
  follows is dropped.** One nothing in any project follows becomes an `unlinked-rule`,
  which fails.
- **A `kept-by-nothing` or `solves-no-problem`** is dropped when another
  project's docs settle it, such as a technical rule only another project's
  component follows.

The server settles the findings of every project it combines the same way.
