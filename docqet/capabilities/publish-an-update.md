---
docqet: capability
id: publish-an-update
name: Publish an update
description: >-
  The team shows an update to the app's users once they have the change, and can
  take it back.
stability: prototype
within: feature:updates
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:coding-agent]
follows: [rule:only-published-updates-show]
uses: [concept:update]
---

A change can be live but switched off, so its update is published when it's
switched on.

## Includes

- They mark a draft to publish once it's live. It's published when the pipeline
  that deploys the app says all the commits it names are live.
- That's off unless they choose it, for each update. One in a release is always
  published by hand, and one taken back stays a draft until they choose again.

## Closing feedback

Publishing one that answers feedback offers to close that feedback. It stays
open unless whoever publishes says so.

## Agents

An agent publishes an update, or marks one to publish once it's live, only when
the engineer it's working for says to.
