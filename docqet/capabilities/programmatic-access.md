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
follows: [rule:a-token-goes-only-where-its-user-said]
---

- Whoever runs the server writes the rules: the same rules that can narrow
  which people get in. A rule names who issued a tool's token, and at least
  one thing that says which tool it is, such as its repository or account.
- The server never hands such a tool a token or a secret. One that acts for a
  person can be [let in by them](let-a-tool-act-for-you.md) instead.
- A tool let in by a rule can do whatever a person can, including sending states.
