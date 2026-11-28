---
docqet: component
id: steps-page
name: Steps page
description: >-
  Steps, `ui/src/pages/steps`: what would raise readiness most,
  by area, for whatever is in scope, with gaps and open decisions beside it.
within: component:ui
serves: [capability:steps]
gaps:
  - id: decisions-as-work
    name: Open decisions show as work to do
    impact: negligible
    likelihood: certain
    reach: some
    description: >-
      Open decisions are a tab here, beside gaps, as if they were only work
      to do. They belong with the choices already made, as the record of
      what's undecided.
---

It answers "what should we do next, and how much would it help?" Its scope
picker narrows every figure to a problem, persona, initiative or area.
