---
docqet: component
id: engine
name: Engine
description: >-
  What the CLI and the server both use to read Docqet: indexing a project,
  checking it, putting a product's projects together, and working out
  maturity, readiness, risk and steps.
is: archetype:library
serves:
  - capability:index-a-project
  - capability:check-for-findings
  - capability:view-a-product
  - capability:view-level-claims
  - capability:score-risk
  - capability:roll-up-exposure
  - capability:work-out-maturity
  - capability:view-readiness
  - capability:find-the-next-step
  - capability:narrow-to-an-initiative
  - capability:narrow-to-areas
  - capability:narrow-to-features
  - capability:narrow-to-personas
  - capability:view-problems
follows: [rule:core-never-touches-the-filesystem]
---

The engine is the packages under `api/internal/` that touch no terminal, network
or database: `index` and `check` work on one project's state, `combine` puts
a product's states together, and `derive` works everything else out from the
result. The CLI and the server call the same functions, so a number never
differs between the terminal and the browser.

It runs in order: index each project, check it, combine the product, derive.
Nothing derived is stored; each read works it out again from the states.

The stability rubric, in `api/internal/rubric`, is built in and shared by
everything that reads it, so nothing may change it.
