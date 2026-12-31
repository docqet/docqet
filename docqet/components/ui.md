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
  - capability:view-the-rubric
  - capability:score-risk
  - capability:roll-up-exposure
  - capability:work-out-maturity
  - capability:view-readiness
  - capability:find-the-next-step
  - capability:view-personas
  - capability:narrow-to-an-initiative
  - capability:narrow-to-areas
  - capability:narrow-to-features
  - capability:narrow-to-personas
  - capability:view-a-product
  - capability:view-findings
  - capability:see-what-is-for-no-problem
  - capability:view-tradeoffs
  - capability:view-rules
  - capability:view-concepts
  - capability:view-entries
  - capability:search-the-docs
  - capability:view-mechanisms
  - capability:view-components
  - capability:preview-a-change
  - capability:look-up-a-docqet-word
  - capability:decide-what-to-write
  - capability:view-feedback
  - capability:categorize-feedback
  - capability:relate-feedback-to-docs
  - capability:group-matching-feedback
  - capability:close-feedback
  - capability:delete-feedback
  - capability:view-updates
  - capability:write-an-update
  - capability:relate-an-update
  - capability:group-updates-into-a-release
  - capability:publish-an-update
  - capability:sign-in
follows: [rule:ui-reads-only-the-api]
---

How it's laid out is in [the UI's README](../../ui/README.md), and its move to
the API in [The UI](../../docs/architecture/ui.md).

Every view works the same way, so these hold across all its parts:

- **It reads only the server's API, except for code.** No view reads a state
  file, so what the browser shows is what the server has applied. The code a
  place is on is never in what the server holds: the browser reads it
  straight from the repository's host, as
  [The browser reads code straight from the repository](../tradeoffs/code-fetched-by-the-browser.md)
  describes.
- **The view is in the URL.** The path says which section or doc is
  showing, one address for each, such as `/gaps` or
  `/capabilities/deposits`. The query says its tab, its list's filters and
  the scope. Back and forward work, any view can be linked to, and an older
  address, all in the query, such as `?capability=deposits`, is replaced
  with its path. One naming a product or project the server doesn't have
  shows what it can in its place, and says so over the page.
- **A page's trail is where it sits**, the same for everyone, however the
  reader got there. The server answers every path that isn't a file or
  under `/api` with the UI's page, so the UI is served at the root of its
  server.
- **A doc's page peeks before it moves.** On a doc's page, a link to any
  other doc, wherever it is on the page, opens a peek at it rather than
  leaving, and so does one on the overview: `src/components/peek/`. Each peek is a window fixed over the
  whole app, bar and side nav included, with a title bar to drag it by,
  minimize (to a tray along the bottom), maximize and close, and a corner
  to size it from. Several can be open, eight at most, each opening clear of
  the others: a link on the page opens another, and a link in one opens
  another beside it, which shows the path it was reached by and how it
  relates to the one it came from. The shell's one link
  handler, `followLink`, and `go` in `src/routes.ts` decide it, so every
  link and row does it with nothing of its own. Each open peek is a
  `?peek=<kind>:<id>` in the address, in stacking order, and opening the
  first is a step in the tab's history, so back closes them; the path each was
  reached by, and whether it's minimized or maximized,
  is kept with that entry. Its Open page and the trail are marked
  `data-navigate`, and always move. Lists, the map and every other view
  still move, and the map's peek is docked, one at a time.
- **Each view answers a question.** A view's parts are the components within
  this one, each saying the question it answers.
