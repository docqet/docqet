---
docqet: tradeoff
id: tokens-verified-locally
name: Tokens verified locally
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  The server checks a token's signature and claims against keys it holds,
  and never asks the provider about a token.
benefit: >-
  No request waits on the provider, and a provider outage stops new sign-ins,
  not work already signed in.
drawback: >-
  A token revoked at the provider, or belonging to someone disabled there,
  keeps working until it expires, usually within the hour.
---

Asking the provider on each request, through userinfo or introspection,
would cut that hour to nothing, at the cost of a call on every request and an
outage whenever the provider is down. Google's access tokens can't be
introspected anyway.
