---
docqet: tradeoff
id: provider-is-source-of-truth
name: Payment provider is the source of truth
kind: technical
on: [component:billing]
description: >-
  The provider is the source of truth for invoices and billing details, and
  our row only links to it: we keep the least needed to find an invoice and
  relate its blocks.
drawback: >-
  Reading an invoice is a call to the provider, and a provider without hosted
  pages doesn't fit.
---
