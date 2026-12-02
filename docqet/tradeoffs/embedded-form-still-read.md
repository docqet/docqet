---
docqet: tradeoff
id: embedded-form-still-read
name: The embedded form is still read
kind: technical
on: [component:index]
description: >-
  Gaps, tradeoffs and decisions written in the doc they're about, the form
  before each was a doc of its own, are still read, each as the doc it
  became, with a finding saying to write it as one.
benefit: >-
  Old commits index as they always did, so applying them, as a project's
  first apply from an old commit does, keeps working.
drawback: >-
  The indexer carries code for a form nothing should be written in now, and
  a doc written that way indexes with findings rather than failing.
---
