---
docqet: capability
id: mark-stability-in-an-app
name: Mark how stable an app's parts are
description: >-
  Engineers say which capability a part of their app is, and the app marks it
  with the stability level its team declares, by itself from then on.
stability: prototype
within: feature:stability
used-by: [persona:engineer, persona:product-engineer]
follows:
  - rule:users-never-know-of-docqet
uses: [concept:stability-level, concept:capability]
---

## Includes

- They never say a level themselves, so an app can't disagree with what's
  declared, and nothing in it changes when a level does.
- A mark is about one capability. Where a part of the app has several, each gets
  its own.
- They can call a capability what the app calls it.
- They choose whether what's GA is marked. It isn't unless they say so. A draft
  never is.
- They match everything around a mark to the app's look, but not the levels'
  colors, which are the same in every app.
- They find out before the app ships when they've named a capability that isn't
  declared.
- They can use capabilities another project of the product declares.
