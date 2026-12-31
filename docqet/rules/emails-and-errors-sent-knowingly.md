---
docqet: rule
id: emails-and-errors-sent-knowingly
name: A user's email or an error's details never go without the user being told
kind: product
description: >-
  Either the user agrees to each, or, where the app's team always sends them,
  the app says so where the user gives their feedback, without them having to
  look for it.
uses: [concept:feedback]
---

The app's team chooses which it is, for each on its own:

| The team chose | The user agreed | It's sent |
| --- | --- | --- |
| To ask | Yes | Yes |
| To ask | No | No |
| Always to send it | Wasn't asked, but was told | Yes |
| Neither | Wasn't asked | No |

An error's details are only ever sent with an issue. An app that always sends
an email but doesn't know it asks for it, and the user can say no.

An email that was always sent never counts as the user agreeing to be written
to, and the team can tell the two apart.
