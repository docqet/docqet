---
docqet: decision
id: what-a-removed-project-leaves
name: What a removed project leaves behind
kind: product
on:
  - capability:remove-a-project
  - capability:view-feedback
  - capability:view-updates
  - capability:show-updates-in-an-app
question: >-
  When a project is taken off the server, do the feedback its users gave and
  the updates they were told go with it, or stay?
---

Today both stay on the server, and show again if the project is applied again.

- **Feedback** stops showing in the browser, unless it's grouped with feedback
  that still shows. The command line and the API still give the team all of it.
- **Updates** stop showing to the team in the browser, while the command line
  and the API still give them. The project's apps go on showing its users the
  published ones.

The two can have different answers. An app may still be in use after its project
was renamed or moved, and its users would lose what they'd been told.
