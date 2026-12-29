---
docqet: component
id: react-library
name: React library
description: >-
  The React library an app installs, `packages/react`, to take feedback from
  its users and show them what's changed.
serves:
  - capability:give-feedback
  - capability:take-feedback-in-an-app
  - capability:read-updates
  - capability:show-updates-in-an-app
---

It runs in other teams' apps, so it depends on React alone and shares no code
with the [UI](ui.md). Its styles are plain CSS, with a variable for each color,
so it neither changes the app around it nor needs the app's own library of
components.

It's one package, `@docqet/react`, in two parts:

- **`@docqet/react/feedback`**: the ways to reach the form, the form itself, and
  sending what's said to the server. Its classes start with `fbk-`.
- **`@docqet/react/updates`**: the ways to open the panel, the panel itself, and
  remembering what each person has read, in their browser, by update. The
  server never learns who read what. Its classes start with `upd-`.

Each part has its own import and styles, and neither imports the other, so an
app gets only what it uses. One that uses both hands the panel's "Give
feedback" to the feedback form itself.

Everything an app's team chooses, they choose in the app's code, as props on
each part's provider. How to use it is in
[its README](../../packages/react/README.md), and `make feedback-demo` runs a
made-up app with both.
