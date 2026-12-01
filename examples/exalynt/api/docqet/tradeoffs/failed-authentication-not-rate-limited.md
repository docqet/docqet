---
docqet: tradeoff
id: failed-authentication-not-rate-limited
name: Failed authentication isn't rate limited
kind: product
on: [capability:access-tokens]
description: Requests that fail to authenticate aren't rate limited.
drawback: >-
  Each request with a bad token costs a lookup that nothing counts, though a
  token can't be guessed. That matters only if someone floods the API with bad
  tokens.
---
