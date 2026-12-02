---
docqet: problem
id: tools-use-a-persons-login
name: Tools get in with a person's login
description: >-
  CI and the tools we build on what's known about our software have to get in
  as someone, so they share one person's login, and we can't cut one tool off
  without breaking the others.
felt-by: [persona:engineer]
---

Nor can we tell which one did something, or cut one off without locking that
person out.

When the login leaks, or its owner leaves, every tool stops at once, and
fixing it means finding everything that used it.
