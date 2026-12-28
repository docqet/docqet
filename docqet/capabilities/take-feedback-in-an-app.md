---
docqet: capability
id: take-feedback-in-an-app
name: Take feedback in an app
description: >-
  Engineers add feedback to their app or site, choosing how its users reach it,
  what it asks them and how it looks, so what they say is collected with the
  project it's about.
stability: prototype
within: feature:feedback
used-by: [persona:engineer, persona:product-engineer]
follows:
  - rule:feedback-from-the-team-or-its-apps
  - rule:users-never-know-of-docqet
uses: [concept:feedback, concept:project]
---

## Includes

- They use several ways to reach it in one app, such as one that's always at
  hand and one beside a new part of the app.
- They can say which doc a part of the app is about, so feedback given there is
  already tied to it.
- They choose whether users are asked what type of feedback it is, and give the
  types names, descriptions and icons of their own.
- They choose whether users are asked to sum it up in a line. They aren't
  unless the app's team says so, since it's one more thing to fill in.
- They can give an email address, which the form offers as another way to reach
  them.
- They let each app in by itself, so they can replace its key or cut it off
  without touching the others.
