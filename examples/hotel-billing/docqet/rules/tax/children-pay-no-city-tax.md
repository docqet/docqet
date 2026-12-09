---
docqet: rule
id: children-pay-no-city-tax
name: Children pay no city tax
kind: formula
description: >-
  Guests under 16 aren't charged city tax. That's the hotel's own choice: it
  pays the city their tax itself.
uses: [concept:charge]
respects: [constraint:city-tax-owed-per-guest-night]
---
