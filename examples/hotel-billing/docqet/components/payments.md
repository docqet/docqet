---
docqet: component
id: payments
name: Payments
description: >-
  Taking card payments through the payment provider, for deposits and payment
  links.
serves: [capability:deposits, capability:pay-by-link]
---

The guest types their card into the provider's form, which hands the app a
token. `takePayment` sends the provider that token and the amount, and keeps
the reference it sends back. Card numbers never reach the app.

The integration tests run against the provider's sandbox
(`test/integration/sandbox.ts`), which accepts any test token instantly. Real
payments can take seconds.
