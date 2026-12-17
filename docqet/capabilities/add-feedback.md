---
docqet: capability
id: add-feedback
name: Add feedback
description: >-
  Anyone on the team adds feedback themselves: what a user told them, such as
  on a call or in an email, or something they noticed while working on the
  software.
stability: prototype
within: feature:feedback
used-by: [persona:support, persona:product-owner, persona:product-engineer, persona:engineer, persona:coding-agent]
follows:
  - rule:feedback-from-the-team-or-its-apps
  - rule:only-chosen-details-kept
  - rule:a-user-counts-once
  - rule:nothing-only-an-agent-can-do
uses: [concept:feedback]
---

They do it where they're working, such as the terminal, signed in as they are
for everything else on the team's server.

## Includes

- They say whether it's a user's or their own. A user's is kept as close to
  that user's words as they have, and can say which user it was.
- They can give it a type and a summary, and tie it to the docs it's about, as
  they add it.
- Its metadata says how it was added and by whom, so the rest of the team
  knows who to ask about it.
- An agent adds it on behalf of the engineer it's working for, who decides
  that it's added. It never adds any on its own.
