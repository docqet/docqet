---
docqet: capability
id: close-feedback
name: Close feedback
description: >-
  The team closes feedback they're done with, so what's open is what still
  matters to them, and reopens it if it turns out they weren't.
stability: prototype
within: feature:feedback
used-by: [persona:support, persona:product-owner, persona:product-engineer]
follows:
  - rule:feedback-changes-no-intention
uses: [concept:feedback]
---

Nothing has to be closed. Feedback can stay open for good, such as praise.

Closing a group closes all the feedback in it. The group itself is never open
or closed, so feedback added to it later is open like any other.
