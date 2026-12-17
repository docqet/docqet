---
docqet: component
id: feedback-library
name: Feedback library
description: >-
  The React library an app installs to take feedback, `packages/feedback`: the
  ways to reach the form, the form itself, and sending what's said to the
  server.
serves: [capability:give-feedback, capability:take-feedback-in-an-app]
---

It runs in other teams' apps, so it depends on React alone and shares no code
with the [UI](ui.md). Its styles are plain CSS, each class starting with
`fbk-`, with a variable for each color, so it neither changes the app around it
nor needs the app's own library of components.

Everything an app's team chooses, they choose in the app's code, as props on
one provider. How to use it is in
[its README](../../packages/feedback/README.md), and `make feedback-demo` runs
a made-up app that takes feedback with it.
