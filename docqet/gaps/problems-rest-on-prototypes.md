---
docqet: gap
id: problems-rest-on-prototypes
name: Problems rest on Prototype capabilities
kind: product
on: [capability:record-a-problem, capability:view-problems, capability:view-problems-at-a-glance]
affects: [outcome:security/alpha/stable-dependencies]
impact: inconvenient
likelihood: possible
reach: most
description: >-
  Recording a problem and seeing what solves it rest on capabilities still at
  Prototype, so how a problem is written down, and what its figures say, can
  change under them until those settle.
---

Recording a problem relies on
[indexing a project](../capabilities/index-a-project.md),
[checking for findings](../capabilities/check-for-findings.md) and
[writing docs beside the code](../capabilities/write-docs.md). Viewing
problems, one by one or at a glance, relies on
[viewing a product](../capabilities/view-a-product.md) and
[applying states](../capabilities/apply-states.md), what must be kept to on
[viewing constraints](../capabilities/view-constraints.md), and its figures
on [maturity](../capabilities/work-out-maturity.md),
[readiness](../capabilities/view-readiness.md),
[the next step](../capabilities/find-the-next-step.md),
[exposure](../capabilities/roll-up-exposure.md) and
[risk](../capabilities/score-risk.md). It closes as each of them reaches
Alpha.
