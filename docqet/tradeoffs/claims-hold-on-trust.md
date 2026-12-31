---
docqet: tradeoff
id: claims-hold-on-trust
name: What a capability promises holds unless a gap says otherwise
kind: product
on: [capability:view-readiness, capability:view-the-rubric, capability:check-for-findings]
description: >-
  A rule or outcome a capability is expected to keep holds on
  trust unless an open gap or decision says it doesn't. It isn't a checklist ticked off with evidence.
benefit: >-
  It supports engineering judgment rather than gating it: calling something a
  level takes no paperwork, and the one thing anyone writes is what falls
  short and how much it matters.
drawback: >-
  Silence counts as met. A shortfall nobody wrote leaves a capability counting
  in full, nothing shows which promises anyone looked at, and evidence, where
  there is some, never raises readiness.
---

Readiness is lowered only by the gaps and decisions people write,
nothing has to be shown met before something is called a level, and having no
evidence is never a finding.

## What we weighed

- **A checklist backed by evidence.** Each capability would have a checklist
  of the rules it follows and the outcomes its level expects,
  each verified, attested, waived, a known gap, or unaccounted, with
  readiness the share that's backed. It would show what nobody has looked at,
  but it makes the rubric a gate by another route: readiness would wait on
  proof, people would write `docqet:verifies` comments to raise it, and every
  outcome that doesn't apply would need saying so.
- **An earned level beside the declared one**, the highest level whose
  checklist is covered. It needs the checklist, so it goes with it.
- **Prototypes claiming no rules**, so a rule written before it's built
  wouldn't need a gap on every Prototype that doesn't keep it yet. Every
  level is treated the same instead: a Prototype isn't yet expected to hold
  to its rules, so a gap affecting one costs it no
  [maturity](../concepts/maturity.md), and its
  [risk](../concepts/risk.md) is what it could do wherever it is, so a
  second way of saying it isn't held would only make the model harder to
  explain.

## What softens it

- Evidence still shows, on each rule, as how we know it holds.
- Silence can be made visible without scoring it, such as how many rules are
  held on trust beside readiness. What the docs should record about it is
  [what met means](../decisions/what-met-means.md).
- A review against a level goes through its outcomes one by one, so one that
  nobody checked is said rather than passed over. `docqet rubric --for` says
  to check each that nothing written affects.

Revisit if readiness is often found to count in full what turns out not to
hold.
