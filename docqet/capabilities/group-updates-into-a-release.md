---
docqet: capability
id: group-updates-into-a-release
name: Group updates into a release
description: >-
  The team puts updates together under a name, such as a version or a launch,
  and publishes them all at once.
stability: prototype
within: feature:updates
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:coding-agent]
follows: [rule:only-published-updates-show, rule:an-update-is-read-once]
uses: [concept:release, concept:update]
---

## Includes

- They add an update to a release that's already out, and only that update is
  unread.
- They add an update that's already published, which stays published.
- They take back a whole release, or one update in it.
