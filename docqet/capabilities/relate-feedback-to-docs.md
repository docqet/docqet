---
docqet: capability
id: relate-feedback-to-docs
name: Relate feedback to docs
description: >-
  The team ties feedback to the docs it's about, such as a capability, a
  problem or a gap, so it's seen beside them.
stability: prototype
within: feature:feedback
used-by: [persona:support, persona:product-owner, persona:product-engineer, persona:engineer, persona:coding-agent]
follows:
  - rule:feedback-changes-no-intention
  - rule:nothing-only-an-agent-can-do
uses: [concept:feedback, concept:doc]
---

Where an app has already tied it to a doc, the team can change that.
