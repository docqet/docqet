---
docqet: capability
id: categorize-feedback
name: Categorize feedback
description: >-
  The team sorts each piece of feedback by what it is: an issue, an idea, a
  question or praise.
stability: prototype
within: feature:feedback
used-by: [persona:support, persona:product-owner, persona:product-engineer, persona:engineer, persona:coding-agent]
follows:
  - rule:nothing-only-an-agent-can-do
uses: [concept:feedback]
---

Where an app asks its users what type it is, the team corrects what they
picked. Feedback nobody has given a type can be found on its own, to sort.
