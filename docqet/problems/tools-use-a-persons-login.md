---
docqet: problem
id: tools-use-a-persons-login
name: Tools get in with a person's login
description: >-
  CI and the tools we build on what's known about our software have to get
  in as someone, so they share one person's login, and we can't cut one tool
  off, or tell which one did something, without breaking the others or
  locking that person out.
felt-by: [persona:engineer]
---

When the login leaks, or its owner leaves, every tool stops at once, and
fixing it means finding everything that used it.
