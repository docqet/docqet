---
docqet: rule
id: ui-reads-only-the-api
name: The UI reads a product only from the server's API
kind: technical
description: >-
  Every doc and figure the UI shows comes from the server's API. It never
  reads a state file, or works out maturity, readiness, risk or exposure
  itself.
uses: [concept:product, concept:state]
---

Code isn't covered: the server never has it, so the browser reads the code an
annotation is on straight from the repository's host.
