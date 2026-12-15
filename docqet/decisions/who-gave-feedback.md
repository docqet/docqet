---
docqet: decision
id: who-gave-feedback
name: Who gave feedback
kind: product
on:
  - capability:give-feedback
  - capability:pass-on-feedback
  - capability:view-feedback
  - capability:group-matching-feedback
impact: damaging
likelihood: possible
reach: some
question: >-
  Is who gave feedback kept with it: never, only when the user chooses to say,
  or always as an ID from the app that names nobody?
---

- **Never**: nothing personal is held. Nobody can be answered, and one user
  saying something five times looks like five users.
- **Only when the user chooses**, such as by leaving an email: the team can
  answer those who want it. Docqet then holds personal data, and those who
  leave nothing still can't be told apart.
- **An ID from the app**: users can be told apart and counted without Docqet
  knowing who they are. Answering one means looking the ID up in the app.

The last two can go together. What's kept before this is answered can't be
put right later: a name that shouldn't have been kept has been, and feedback
kept without one can't be tied to anyone.
