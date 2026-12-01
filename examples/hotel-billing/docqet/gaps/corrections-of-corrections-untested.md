---
docqet: gap
id: corrections-of-corrections-untested
name: Corrections of corrections untested
kind: technical
on: [component:ledger]
affects: [outcome:maintainability/ga/others-can-change]
impact: damaging
likelihood: expected
reach: few
description: >-
  Nothing tests correcting a line that is itself a correction, so a change to
  how corrections work in `correct` could stop a twice-corrected charge
  netting to zero without anything failing.
---
