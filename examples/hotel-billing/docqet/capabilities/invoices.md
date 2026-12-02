---
docqet: capability
id: invoices
name: Invoice a company
description: Bookkeepers invoice each company once a month for its staff's stays.
stability: alpha
within: feature:company-accounts
solves: [problem:company-debts-go-unwatched]
follows: [constraint:invoice-numbers-in-sequence]
uses: [concept:company-account]
---

## Includes

- Bookkeepers record a company's payment against its invoice.
