---
docqet: capability
id: sign-in
name: Sign in
description: >-
  Someone the team's identity provider lets in signs in to the team's server
  through it, and sees all its projects until they sign out or the
  provider's sign-in runs out.
stability: alpha
within: feature:authentication
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
---

- Whoever runs the server leaves it open, or points it at the team's
  identity provider, optionally with rules that let in only some of its
  people, such as one domain or group.
- People sign in from the browser, or from the command line, which sends
  them through the same browser sign-in, first saying what they're allowing.
- In a browser, going to the provider is their choice: Docqet first asks
  them to sign in, naming the team's provider, with its logo for the
  common ones. A sign-in that runs out while the browser stays open is
  renewed without asking.
- The server keeps no record of who's signed in from a browser. Each request
  brings the provider's proof, and the server checks it. How long that lasts,
  usually about an hour, bounds how long someone removed there keeps access.
- On the command line, a sign-in lasts 90 days, for as long as the provider
  still lets the person in, which the server asks it every hour. Where the
  provider gives no way to ask, it lasts a day.
