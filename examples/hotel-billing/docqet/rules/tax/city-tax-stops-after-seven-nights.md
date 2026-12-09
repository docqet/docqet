---
docqet: rule
id: city-tax-stops-after-seven-nights
name: City tax stops after seven nights
kind: formula
description: >-
  A guest staying longer than seven nights is charged city tax for the first
  seven only. That's the hotel's own choice: it pays the city the rest itself.
uses: [concept:charge]
respects: [constraint:city-tax-owed-per-guest-night]
---
