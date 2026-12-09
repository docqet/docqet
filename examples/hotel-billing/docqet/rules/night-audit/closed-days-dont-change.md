---
docqet: rule
id: closed-days-dont-change
name: A closed day can't change
kind: lifecycle
description: >-
  Once a business day is closed nothing is added to it, since its takings have
  already gone to the accountant.
uses: [concept:business-day, concept:charge]
---

A correction to a closed day goes on the current one.
