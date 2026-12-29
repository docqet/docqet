---
docqet: tradeoff
id: no-sessions
name: No sessions for browsers
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  The server keeps no sessions for browsers. The cookie carries the provider's
  own ID token, which the server verifies on every request.
benefit: >-
  Nothing is stored or looked up for people reading in a browser, which is most
  of them, and nothing ties a person to one server process.
drawback: >-
  The server can't end a browser's sign-in: signing out clears one cookie, and
  a copy of the token works until it expires. The cookie holds the whole
  token, so a token over about 4 KB can't sign in from a browser.
---

Sessions were the alternative. The command line and tools have
[tokens the server keeps](tokens-only-for-what-acts-for-a-person.md), and a
browser's sign-in could be one more, at the cost of a row for every sign-in and
a call to the provider every hour for each.

Look again when someone needs to end a browser's sign-in from the server, or
ID tokens grow past what a cookie holds.
