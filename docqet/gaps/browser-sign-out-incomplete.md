---
docqet: gap
id: browser-sign-out-incomplete
name: Signing out in a browser is hard to find, and leaves the provider signed in
kind: product
on: [capability:sign-out]
affects: [outcome:utility/alpha/end-to-end, outcome:usability/alpha/main-path]
impact: inconvenient
likelihood: expected
reach: some
description: >-
  The UI has no sign-out control, only the /auth/logout address, and signing
  out there leaves the provider signed in, so anyone using that browser gets
  straight back in as the same person.
---

`docqet logout` signs out of the command line completely. In a browser,
`/auth/logout` clears the cookie and says the provider still has the person
signed in, rather than going back to the UI and signing them in again
without asking.

Closing it takes a sign-out control in the UI, shown only when the server
has sign-in set up, and either signing out at the provider too, through its
`end_session_endpoint`, or narrowing what sign-out promises to Docqet alone.
