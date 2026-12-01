---
docqet: tradeoff
id: tax-inside-payments-provider
name: Tax handled by the payments provider, not its own
kind: technical
on: [component:billing]
description: >-
  Tax is part of the payments provider, not a provider of its own: the
  provider already holds the billing address tax is worked out from, and
  issues the invoice the tax goes on, so a separate tax provider would pull
  billing details out of it and push tax lines back in.
drawback: >-
  A payments provider that can't work out tax has to call a tax service inside
  its own implementation. That matters only if a payments provider that can't
  work out tax is added.
---
