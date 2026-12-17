---
docqet: gap
id: feedback-keeps-what-an-app-sends
name: Whatever an app sends with feedback is kept
kind: product
on: [capability:give-feedback]
affects: [rule:only-chosen-details-kept]
impact: negligible
likelihood: possible
reach: few
description: >-
  Nothing checks what an app sends with feedback against what its team chose,
  so an email sent by mistake is kept. Rated for made-up data, which is all a
  prototype takes.
---

The choice is made only in the app's own setup for now. With real users, it
could be damaging, since what's kept would be about real people. Closing it takes
[choosing what feedback captures](../capabilities/choose-what-feedback-captures.md),
so there's a choice in Docqet to check what's sent against, and leave the rest
out.
