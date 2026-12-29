---
docqet: initiative
id: mvp
name: MVP
description: >-
  The first version of Docqet worth relying on: writing intention beside
  the code and keeping it true, and reading the problem space and the
  product.
for:
  - persona:product-owner
  - persona:product-engineer
  - persona:engineer
  - persona:coding-agent
  - persona:newcomer
  - persona:support
---

It includes seeing where what's built differs from what was meant, how ready
it is and what to do next.

The MVP is every capability in four of Docqet's five areas: the
[problem space](../areas/problem-space.md), the
[product](../areas/product-space.md), [intent as code](../areas/intent-as-code.md)
and [understanding state](../areas/understanding-state.md). It leaves out:

- **How it's built.** The [technical area](../areas/technical-space.md), its
  mechanisms and components. It solves no problem about understanding how
  the software is built, such as
  [no shared picture of how it's built](../problems/no-shared-picture-of-how-its-built.md).
  Where a capability in it reaches into how it's built, such as the
  components on the map or the last leg of a way in, that part is outside
  the MVP too.
- **What the server observes.** The rest of
  [sharing](../features/sharing.md), and the test and QA
  [results](../capabilities/send-test-results.md) sent beside each state.
  [Applying states](../capabilities/apply-states.md) is in: a product's
  projects are read from what the server has applied, so seeing the product
  needs it.
- **What users say.** [Feedback](../features/feedback.md), from the people
  using the software.
- **What users are told.** [Updates](../features/updates.md), shown to the
  people using the software.
- **Who's let in.** [Authentication](../features/authentication.md): signing
  in and out through the team's identity provider, and letting CI and other
  tools in.
- **Change over time.** [History](../features/history.md), how
  docs [changed](../capabilities/view-doc-changes.md) between commits, and
  [renaming](../capabilities/rename-a-doc.md) with a record of what something
  became.
