---
docqet: tradeoff
id: no-sessions
name: No sessions
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  The server keeps no sessions. The browser's cookie and the CLI's bearer
  token carry the provider's own ID token, which the server verifies on every
  request.
benefit: >-
  Nothing to store, migrate or clean up, the same on SQLite or Turso, and
  nothing tying a person to one server process.
drawback: >-
  The server can't end a sign-in: signing out clears one cookie or file, and
  a copy of the token works until it expires. The cookie holds the whole
  token, so a token over about 4 KB can't sign in from a browser.
---

Sessions were the alternative: revocable, but a table, a migration and
cleanup for both databases, for a server that otherwise stores only states.

Look again when someone needs to end a sign-in from the server, or tokens
grow past what a cookie holds.
