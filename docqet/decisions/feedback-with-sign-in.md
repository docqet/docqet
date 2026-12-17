---
docqet: decision
id: feedback-with-sign-in
name: Feedback on a server with sign-in
kind: product
on: [capability:give-feedback, capability:take-feedback-in-an-app]
question: >-
  On a server that lets in only the team, how does it know that feedback comes
  from one of the team's own apps, when the people giving it never sign in to
  Docqet?
---

Until it's answered, a server takes feedback only when it has no sign-in, so
only with made-up data. Anyone who can reach that server can give feedback.

The options so far:

- **A public key for each project**, sent by the app. It's simple, and anyone
  can copy it from the page, so it needs limits on where it's used from and how
  often.
- **The app's own server sends it on**, with a token only that server has.
  Nobody else can give feedback, and each app needs a server to do it.
- **The app's server signs who the user is**, and the app sends that with the
  feedback, so the user can be trusted too.
