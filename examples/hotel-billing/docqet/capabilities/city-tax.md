---
docqet: capability
id: city-tax
name: Charge city tax
description: >-
  The software adds the city's tourist tax to each guest's bill, night by
  night.
stability: alpha
within: feature:guest-bills
solves: [problem:guests-leave-owing, problem:guests-billed-more-than-they-owe]
follows:
  - rule:city-tax-per-guest-night
  - rule:children-pay-no-city-tax
  - rule:city-tax-stops-after-seven-nights
uses: [concept:bill, concept:charge]
---

## Includes

- Clerks see the city tax on a guest's bill, night by night.
