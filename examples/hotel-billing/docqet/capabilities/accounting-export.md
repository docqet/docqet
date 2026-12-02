---
docqet: capability
id: accounting-export
name: Export takings to accounting
description: >-
  Bookkeepers export each closed day's takings to the hotel's accounting
  software.
stability: alpha
within: feature:closing-the-day
solves: [problem:takings-rekeyed-by-hand]
follows: [rule:closed-days-dont-change]
uses: [concept:business-day]
---
