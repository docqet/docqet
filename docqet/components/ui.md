---
docqet: component
id: ui
name: UI
description: >-
  The web app `docqet` serves, built into the binary, that shows a product's
  projects, reading only the server's API.
is: archetype:web-app
serves:
  - capability:overview
  - capability:map
  - capability:readiness
  - capability:steps
  - capability:personas
  - capability:initiative-scope
  - capability:product-view
  - capability:seeing-findings
  - capability:choices
  - capability:language
  - capability:how-its-built
  - capability:preview
---

How it's laid out is in [the UI's README](../../ui/README.md), and its move to
the API in [The UI](../../docs/architecture/ui.md).

Every view works the same way, so these hold across all its parts:

- **It reads only the server's API.** No view reads a repository or a state
  file, so what the browser shows is what the server has applied, or what
  `docqet preview` serves for the working tree.
- **The view is in the URL.** The path says which section or doc is
  showing, one address for each, such as `/gaps` or
  `/capabilities/deposits`. The query says its tab, its list's filters and
  the scope. Back and forward work, any view can be linked to, and an older
  address, all in the query, such as `?capability=deposits`, is replaced
  with its path.
- **Where it sits and how you got there are apart.** A page's trail is
  where it sits, the same for everyone. How the reader got there is the
  journey, kept with each entry of the browser tab's history rather than in
  the address, so it never leaks into a link. Going back to a page on it
  cuts it there, so it never comes full circle. The server answers every path that isn't a
  file or under `/api` with the UI's page, so the UI is served at the root
  of its server.
- **Each view answers a question.** A view's parts are the components within
  this one, each saying the question it answers.
