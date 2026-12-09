---
docqet: capability
id: view-personas
name: View personas
description: >-
  Everyone sees, for each persona, the capabilities they use, how far along
  and how ready those are, and what would make them more ready.
stability: alpha
within: feature:personas
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
uses: [concept:persona, concept:readiness, concept:maturity]
depends-on:
  - capability:view-a-product
  - capability:work-out-maturity
  - capability:view-readiness
  - capability:find-the-next-step
  - capability:roll-up-exposure
---

Beside what they use, they see the features that serve them: those with a
capability solving a problem they have, whoever uses it. Serving and using
are each defined where they're shown.

A persona's figures count only what they use. What solves their problems but
someone else does, such as an engineer posting the updates a founder reads,
counts in those problems' readiness, which shows beside theirs, not in their
own. A persona no capability says is used by them has no readiness yet, and
says so, rather than counting what serves them instead.
