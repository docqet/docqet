---
docqet: capability
id: view-claims-beside-evidence
name: View claims beside evidence
description: >-
  Everyone sees each capability's and rule's claim beside what backs it:
  the code that implements it, the tests that verify it and their results,
  and the gaps declared on it.
stability: draft
within: feature:evidence
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows: [constraint:client-code-stays-with-the-client, rule:repository-access-stays-with-the-host]
uses: [concept:evidence, concept:gap, concept:rubric, concept:declared-and-derived]
---

Beside each claim, too, is what its level expects that no evidence backs
yet.

What's declared missing is a gap. What the evidence shows is missing, though
nobody declared it, is a derived shortfall, and it's never a finding that
fails a check: it's the derived side of
[declared and derived](../concepts/declared-and-derived.md).
