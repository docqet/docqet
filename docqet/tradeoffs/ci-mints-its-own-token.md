---
docqet: tradeoff
id: ci-mints-its-own-token
name: CI mints its own token
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  The CLI takes a token from `--token` or `DOCQET_TOKEN` and never looks for
  one from the CI it runs in.
benefit: >-
  The CLI knows nothing about any CI, and works the same on a laptop as in
  CI.
drawback: >-
  A GitHub workflow needs a step that fetches its token. A token fetched once
  can expire during a long backfill, which is then run again.
---

npm's trusted publishing finds GitHub's token itself. Docqet could do the
same, and it's listed as a possible next step in
[OIDC authentication](../../docs/architecture/oidc-authentication.md#possible-next-steps).

Look again when a step in every workflow becomes a nuisance, or backfills
routinely outlive the token.
