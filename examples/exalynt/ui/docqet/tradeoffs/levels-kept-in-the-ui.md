---
docqet: tradeoff
id: levels-kept-in-the-ui
name: Page levels declared in the UI, apart from the docs
kind: technical
on: [mechanism:stability-marks]
description: >-
  Each page's level is declared once in the UI, in `src/featureStability.ts`,
  for the rail and the pages to read, apart from the capability docs' levels
  in the API's repository.
drawback: >-
  A level change is made in both repositories, and nothing checks that they
  agree. That shows when a feature's level is changed in one repository and
  not the other.
---
