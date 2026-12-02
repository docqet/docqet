---
docqet: tradeoff
id: claims-hold-on-trust
name: Claims hold unless a gap says otherwise
kind: product
on: [capability:view-readiness, capability:view-the-rubric, capability:check-for-findings]
description: >-
  A rule, constraint or outcome a capability claims holds on trust unless an
  open gap says it doesn't, and readiness is lowered only by the gaps and
  rated decisions people write. It isn't a checklist ticked off with
  evidence, nothing has to be shown met before something is called a
  level, and having no evidence is never a finding.
benefit: >-
  It supports engineering judgment rather than gating it: calling something a
  level takes no paperwork, and the one thing anyone writes is what falls
  short and how much it matters.
drawback: >-
  Silence counts as met. A shortfall nobody wrote leaves a capability counting
  in full, nothing shows which claims anyone looked at, and evidence, where
  there is some, never raises readiness.
---

## What we weighed

- **A checklist backed by evidence.** Each capability would have a checklist
  of the rules and constraints it follows and the outcomes its level expects,
  each verified, attested, waived, a known gap, or unaccounted, with
  readiness the share that's backed. It would show what nobody has looked at,
  but it makes the rubric a gate by another route: readiness would wait on
  proof, people would write `docqet:verifies` comments to raise it, and every
  outcome that doesn't apply would need saying so.
- **An earned level beside the declared one**, the highest level whose
  checklist is covered. It needs the checklist, so it goes with it.
- **Prototypes claiming no rules**, so a rule written before it's built
  wouldn't need a gap on every Prototype that doesn't keep it yet. Every
  level is treated the same instead: a gap on a Prototype already counts for
  little, through its level's weight in [risk](../concepts/risk.md), and a
  broken claim adds nothing there, so a second way of saying it isn't held
  would only make the model harder to explain.

## What softens it

- Evidence still shows, on each rule and constraint, as how we know it holds.
- Silence can be made visible without scoring it, such as how many rules are
  held on trust beside readiness, and a review against a level can go through
  its outcomes and rules one by one, writing a gap for each that isn't met.
  Whether to is
  [what met means](../decisions/what-met-means.md).

Revisit if readiness is often found to count in full what turns out not to
hold.
