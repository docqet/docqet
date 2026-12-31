---
docqet: gap
id: feedback-keeps-what-an-app-sends
name: Whatever metadata an app sends with feedback is kept
kind: product
on: [capability:give-feedback, capability:choose-what-feedback-captures]
affects: [rule:only-chosen-details-kept]
impact: damaging
likelihood: possible
reach: few
description: >-
  Emails and errors' details are kept only from an app whose team chose them,
  but nothing checks its other metadata, so something personal sent by mistake
  is kept.
---

The rest is chosen only in the app's own setup. It's damaging because what's
kept is about real people. Closing it takes the
team saying in Docqet what else each app may send, so there's a choice to check
it against, and leaving out whatever isn't in it.
