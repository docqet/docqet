---
docqet: rule
id: city-tax-per-guest-night
name: City tax is charged per guest, per night
kind: formula
description: >-
  Each guest on a stay is charged the city's tax for each night, at the rate
  on that night.
uses: [concept:bill, concept:charge]
respects: [constraint:city-tax-owed-per-guest-night]
---
