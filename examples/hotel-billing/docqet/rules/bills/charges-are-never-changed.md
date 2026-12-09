---
docqet: rule
id: charges-are-never-changed
name: A charge is never changed or deleted
kind: invariant
description: >-
  A charge is corrected by adding one for the opposite amount, never changed
  or deleted, so the accountant and the tax office see every charge made,
  mistakes included.
uses: [concept:charge, concept:bill]
respects: [constraint:charges-kept-for-the-tax-office]
---
