---
docqet: capability
id: direct-billing
name: "Bill a guest's company"
description: >-
  Clerks move a guest's bill to their company's account at check-out, so the
  guest leaves without paying.
stability: alpha
within: feature:company-accounts
used-by: [persona:front-desk-clerk]
follows:
  - rule:credit-limit
  - rule:only-named-guests
uses: [concept:bill, concept:company-account]
---
