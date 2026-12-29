---
docqet: capability
id: sign-out
name: Sign out
description: >-
  Someone signed in signs out, so nobody else using the same browser or
  device reaches the server as them.
stability: alpha
within: feature:authentication
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
---

- Signing out forgets the sign-in on that browser or device. It doesn't sign
  the person out of the identity provider.
- On the command line, it ends the sign-in at once, along with any copy of it.
- In a browser, it can't cut off a copy taken from there. A copy works until it
  runs out.
