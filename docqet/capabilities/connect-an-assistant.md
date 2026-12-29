---
docqet: capability
id: connect-an-assistant
name: Connect an assistant
description: >-
  Someone on the team connects the AI assistant they already use, so it answers
  from the product's docs and works with its feedback and updates on their
  behalf.
stability: prototype
within: feature:sharing
used-by: [persona:product-engineer, persona:product-owner]
follows:
  - rule:a-tool-does-only-what-was-allowed
  - rule:a-tool-goes-when-its-person-does
  - rule:intention-only-from-repository
  - rule:nothing-only-an-agent-can-do
  - rule:client-code-stays-with-the-client
uses: [concept:doc, concept:feedback, concept:update, concept:release]
---

## Includes

- They sign in as they do for everything else on the team's server, and choose
  whether the assistant can look, or look and change.
- Signing out of Docqet in the assistant ends its way in at once, where the
  assistant tells Docqet, as Claude Code does.
- The assistant finds and reads any doc, and how ready each part is.
- It views, adds, sorts, groups and closes feedback, and ties it to docs.
- It isn't told who gave feedback, or who on the team wrote an update.
- It drafts, relates, publishes and takes back updates and releases.
- It helps them word a doc, which they then add to the repository themselves.
- Whoever runs the server turns this on, knowing that what an assistant reads
  goes to the company behind it. It needs sign-in set up.
