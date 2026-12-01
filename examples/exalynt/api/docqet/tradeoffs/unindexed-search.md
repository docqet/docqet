---
docqet: tradeoff
id: unindexed-search
name: Unindexed ILIKE search over estimates
kind: technical
on: [component:estimates]
description: >-
  Search is `ILIKE '%word%'` over four columns, with no index: at 2,000
  estimates that's a few milliseconds, measured against the local stack on
  2026-10-23.
drawback: >-
  It scans, which matters only once estimates grow far beyond the 2,000
  measured.
---
