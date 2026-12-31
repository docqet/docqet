---
docqet: component
id: react-library
name: React library
description: >-
  The React library an app installs, `packages/react`, to take feedback from
  its users, and show them what's changed and how stable each part is.
serves:
  - capability:give-feedback
  - capability:take-feedback-in-an-app
  - capability:choose-what-feedback-captures
  - capability:read-updates
  - capability:show-updates-in-an-app
  - capability:mark-stability-in-an-app
  - capability:see-stability-in-an-app
---

It runs in other teams' apps, so it depends on React alone and shares no code
with the [UI](ui.md). Its styles are plain CSS, with a variable for each color,
so it neither changes the app around it nor needs the app's own library of
components.

It's one package, `@docqet/react`, in three parts:

- **`@docqet/react/feedback`**: the ways to reach the form, the form itself, and
  sending what's said to the server. Its classes start with `fbk-`.
- **`@docqet/react/updates`**: the ways to open the panel, the panel itself, and
  remembering what each person has read, in their browser, by update. The
  server never learns who read what. Its classes start with `upd-`.
- **`@docqet/react/stability`**: a mark, with its popover, and a banner, each
  given a capability. Its classes start with `stb-`.

Each part has its own import and styles, and none imports another, so an
app gets only what it uses. One that uses feedback and updates hands the panel's "Give
feedback" to the feedback form itself.

The stability part never talks to the server. `@docqet/react/stability/vite`, a
Vite plugin, runs `docqet list capabilities --json` as the app is built, in each
project's folder when the app gives it several, and puts each started
capability's name and level where the app imports
`@docqet/react/stability/levels`. So a change to that command's output changes
the plugin too. It also looks through the app's code for the capabilities it
names, and fails the build on one that isn't declared. Node runs the plugin's
file as it is, so it imports only types from the rest of the library. The levels'
colors, and the words for what each means, are copies of the UI's and the
guide's.

Everything an app's team chooses, they choose in the app's code, as props on
each part's provider. An email or an error's details also need the server
set up to [collect them](../concepts/server-configuration.md) from that app. How to use it is in
[its README](../../packages/react/README.md), and `make feedback-demo` runs a
made-up app with all three.
