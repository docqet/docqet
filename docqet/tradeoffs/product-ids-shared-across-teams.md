---
docqet: tradeoff
id: product-ids-shared-across-teams
name: Product doc IDs are shared by every team
kind: product
on: [capability:contribute-to-a-shared-doc]
description: >-
  A product doc's ID names one doc across the whole product, so two teams
  can't each have a capability, rule or concept with the same ID.
benefit: >-
  Any project links to another's doc by its ID alone, and a reference means
  the same in every repository.
drawback: >-
  Two services with their own access tokens need two IDs, such as
  `api-access-tokens` and `ui-access-tokens`, agreed across teams.
---

Components, mechanisms, gaps and tradeoffs say how one project builds
something, so their IDs are each project's own.
