---
docqet: capability
id: billing
name: Billing
description: >-
  Clients pay for the capacity they buy with their default payment method, and
  each purchase issues an invoice.
stability: beta
within: feature:paying-for-capacity
solves:
  - problem:engineering-starts-slowly
  - problem:vendor-bills-hard-to-keep-up-with
  - problem:exceptions-hide-in-routine
included-in: [initiative:mvp]
follows:
  - rule:who-manages-billing
  - rule:buying-requires-a-payment-method
  - rule:buying-charges-at-once
  - rule:the-payment-provider-works-out-the-tax
  - rule:purchases-are-quoted-with-their-tax
  - rule:a-changed-total-buys-nothing
  - rule:tax-needs-to-know-where-the-client-is
  - rule:declined-purchases-buy-nothing
  - rule:at-most-20-blocks-per-purchase
  - rule:paying-an-invoice-releases-its-capacity
  - rule:organizations-billing-stays-separate
  - rule:unpaid-invoices-are-paid-with-the-provider
  - rule:company-details-stay-untouched
  - rule:when-company-details-count-as-given
  - rule:capacity-fees-and-infrastructure-billed-separately
uses: [concept:invoice, concept:capacity-block]
---

## Includes

- The payment provider holds each organization's payment methods, billing
  details and invoices, and works out and collects the tax on each invoice from
  the organization's billing address.
- Clients add and remove payment methods, and set a default.
- Clients see the tax on a purchase, as the payment provider works it out,
  before buying, and pay it with the purchase on the same invoice.
- Clients see when a block is pending payment or its payment failed, and pay an
  unpaid invoice.
- Clients view and download invoices and see their payment statuses, on the
  payment provider's pages.
- Admins see purchases, invoices, and their payment statuses.
