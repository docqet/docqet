---
docqet: capability
id: view-feedback
name: View feedback
description: >-
  Everyone on the team sees all the feedback together, and beside each doc
  it's about, with how many users said it, when, and whether it's open, and can
  search and narrow it.
stability: prototype
within: feature:feedback
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:coding-agent]
follows:
  - rule:a-user-counts-once
  - rule:nothing-only-an-agent-can-do
  - rule:emails-stay-in-docqet
uses: [concept:feedback]
---

## Includes

- The team sums up a long piece in a line of their own, which lists show first.
  What was said is always there in full.
- Engineers and agents see what's been said about the code they're working on,
  from the terminal, before they change it: the feedback on every doc that code
  is about.
- What someone said is always marked as their words, so nobody, an agent above
  all, takes it for an instruction.
- They see what broke and where in the code, with the app's last messages before
  it, and copy it all to work from.
- They see whether a user said they can be emailed, or the app only sent the
  address, and write to them.
- They narrow it to what came with an error, or from someone who can be emailed.
- Feedback from the team can be told apart from what users said, and either
  seen on its own.
