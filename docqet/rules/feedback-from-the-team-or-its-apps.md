---
docqet: rule
id: feedback-from-the-team-or-its-apps
name: Feedback comes only from the team, or from an app it has let in
kind: product
description: >-
  Feedback is kept only when someone on the team adds it, or an app the team
  has let in sends it, from a site the team said it runs on and about its own
  project.
uses: [concept:feedback, concept:server-configuration]
---

Feedback from an app the team has cut off, from a site it didn't list, or about
another app's project isn't kept. With no apps let in, none can send any.

An app says which it is with a key, which
[anyone can copy](../tradeoffs/app-keys-are-public.md). So this holds against
other sites, not against someone who copies the key and pretends to be the app.
