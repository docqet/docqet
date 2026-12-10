# API docs

_The reference at `GET /docs/api`, on both `docqet serve` and `docqet ui`:
the OpenAPI spec bundled into one document, rendered by Scalar, with each
endpoint's stability and each group's maturity drawn on top by our own
script. Part of [how `docqet` is built](README.md)._

**Code:** `internal/handlers/http/docs.go` (the page), `docs_bundle.go`
(bundling, and every operation's level), `static/docs/api.yaml` and the files
it references, `static/docs/stability-marks.js` and `.css`.

## How it works

- `NewDocsHandler` bundles the spec once at startup, inlining every `$ref`.
  An operation without a valid `x-stability` fails the bundle, so the server
  won't start rather than serve an unlabeled endpoint.
- The bundler gives each operation below GA an `x-badges` badge, ending its
  name with an invisible U+2060 so the script can find exactly those badges.
  It also writes every operation's level, each tag's levels, and the tags'
  navigation order into `window.DOCQET_STABILITY` on the page. The script
  needs that because Scalar only draws a tag's operations once it's opened.
- `stability-marks.js` watches Scalar's DOM and, as it renders, swaps those
  badges for stability marks, adds a mark to each operation and a maturity
  ring to each tag in the navigation, and adds the overview under the
  introduction's `## Maturity` heading.
- Every endpoint is documented as it's built: a file under
  `static/docs/paths/`, referenced from `api.yaml`'s `paths`, with its
  schemas in `schemas.yml`. `make check` and CI lint the spec with Redocly
  (`redocly.yaml`).
- Only the API under `/api/v1` is documented, and it's all the UI reads.

## Gotchas

- The levels, their colors and wording, and each level's maturity score
  (Prototype 15, Alpha 35, Beta 60, GA 100) are Docqet's own, defined in the
  UI's `stability.ts` and `maturity.ts` and in the server's Go.
  `stability-marks.js` repeats the levels and their wording, and works out a
  group's maturity as the plain average of its endpoints' scores, so a change
  to any of them is a change to it too. `api.yaml`'s introduction repeats
  the levels' wording, but no scores.
- Scalar's markdown styles start with `.scalar-app .markdown`, and are loaded
  after ours. Styles for anything we add inside the introduction must start
  the same way, or Scalar's list and link styles win.
- The overview's heading must stay `## Maturity` in `api.yaml`. Renaming it
  changes the id the script looks for, and the overview silently disappears.

## Known gaps

The API docs' gaps are on the [API docs](../../docqet/components/api-docs.md)
component, in Docqet's own docs.
