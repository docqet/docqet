---
docqet: tradeoff
id: provider-pages-for-billing
name: Billing on the provider's own pages
kind: technical
on: [component:portal]
description: >-
  Payment methods, invoices and company details stay on the payment provider's
  own pages, which Billing opens at an address the API asks the provider for.
  The portal knows nothing of the provider, and shows only a label for the
  default payment method.
drawback: >-
  Clients leave the portal to see an invoice or change how they pay, and a
  portal page left open in another tab doesn't see what they changed there.
---
