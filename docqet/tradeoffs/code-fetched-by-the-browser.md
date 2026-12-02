---
docqet: tradeoff
id: code-fetched-by-the-browser
name: The browser reads code straight from the repository
kind: technical
on: [component:ui]
description: >-
  The UI a server serves shows a place's code by fetching the file in the
  reader's browser, straight from the repository's host. The server never
  fetches, passes on or keeps it.
benefit: >-
  The server holds no client code and no access to any repository, and it
  works with any host the same way, with nothing built for each.
drawback: >-
  Only a host that lets a browser read a file from another site can be
  fetched from, which in practice means public repositories. A private
  repository's code is seen only by following a place's link to its host.
  Up to 200 files a reader has looked at stay in their browser's cache.
---

The browser fetches it through the `raw` template in `docqet.yaml`, without
credentials, and keeps it in the browser's cache by its URL, which names the
commit. The server holds no credentials for any host.

`docqet ui` doesn't need it: it hands the UI the working tree's files
itself, on that machine, from `/api/v1/source`, which `docqet serve` never
serves. `ui/src/services/repository.ts` is where it's done.
