---
docqet: tradeoff
id: errors-only
name: Only errors collected, no page views
kind: technical
on: [mechanism:error-reporting]
description: >-
  Only errors are collected: uncaught ones, and those pages pass to
  `reportError`. No page views, request timings or session recordings.
drawback: >-
  A slow page, or one people give up on without an error, leaves nothing to
  look at.
---
