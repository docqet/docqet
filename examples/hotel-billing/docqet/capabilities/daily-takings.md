---
docqet: capability
id: daily-takings
name: "See the day's takings"
description: >-
  Managers see each closed day's takings, for rooms, food and drink, and tax.
stability: beta
within: feature:closing-the-day
used-by: [persona:manager]
follows: [rule:closed-days-dont-change]
uses: [concept:business-day, concept:charge]
---

## Includes

- Managers compare a day with the same day last year.
