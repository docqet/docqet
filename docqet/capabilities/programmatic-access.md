---
docqet: capability
id: programmatic-access
name: Access the server programmatically
description: >-
  CI and other tools reach the team's server with a short-lived token from
  the team's identity provider, or from where they run, each let in, and cut
  off, by a rule of its own.
stability: alpha
within: feature:authentication
used-by: [persona:engineer, persona:product-engineer]
---

- Whoever runs the server writes the rules: the same rules that can narrow
  which people get in. A rule names who issued a tool's token, and at least
  one thing that says which tool it is, such as its repository or account.
- The server never hands a tool a token or a secret of its own.
- A tool can do whatever a person can, including sending states.
