---
docqet: component
id: ui
name: UI
description: >-
  The web app `docqet` serves, built into the binary, that shows a product's
  projects, reading only the server's API.
is: archetype:web-app
serves:
  - capability:view-problems-at-a-glance
  - capability:view-the-map
  - capability:see-one-thing-on-a-map
  - capability:peek-at-a-related-doc
  - capability:view-level-claims
  - capability:score-risk
  - capability:roll-up-exposure
  - capability:work-out-maturity
  - capability:view-readiness
  - capability:find-the-next-step
  - capability:view-personas
  - capability:narrow-to-an-initiative
  - capability:view-a-product
  - capability:view-findings
  - capability:view-tradeoffs
  - capability:view-rules
  - capability:view-concepts
  - capability:search-the-docs
  - capability:view-mechanisms
  - capability:view-components
  - capability:preview-a-change
---

How it's laid out is in [the UI's README](../../ui/README.md), and its move to
the API in [The UI](../../docs/architecture/ui.md).

Every view works the same way, so these hold across all its parts:

- **It reads only the server's API, except for code.** No view reads a state
  file, so what the browser shows is what the server has applied, or what
  `docqet ui` serves for the working tree. The code a place is on is never
  in what the server holds: `docqet ui` hands it out from the working tree,
  and otherwise the browser reads it straight from the repository's host,
  as [The browser reads code straight from the repository](../tradeoffs/code-fetched-by-the-browser.md)
  describes.
- **The view is in the URL.** The path says which section or doc is
  showing, one address for each, such as `/gaps` or
  `/capabilities/deposits`. The query says its tab, its list's filters and
  the scope. Back and forward work, any view can be linked to, and an older
  address, all in the query, such as `?capability=deposits`, is replaced
  with its path.
- **A page's trail is where it sits**, the same for everyone, however the
  reader got there. The server answers every path that isn't a file or
  under `/api` with the UI's page, so the UI is served at the root of its
  server.
- **A doc's page peeks before it moves.** On a doc's page, a link to any
  other doc, wherever it is on the page, opens a peek at it, a panel
  floating over the page that can be dragged anywhere in the view, rather
  than leaving: `src/components/peek/`. The shell's one link handler,
  `followLink`, and `go` in `src/routes.ts` decide it, so every link and
  row does it with nothing of its own. The peek is `?peek=<kind>:<id>` in
  the address, and opening it is a step in the tab's history, so back closes
  it; what it was reached through from inside it is kept with that entry,
  for its back button. Its Open page and the trail are marked
  `data-navigate`, and always move. Lists, the map and every other view
  still move.
- **Each view answers a question.** A view's parts are the components within
  this one, each saying the question it answers.
