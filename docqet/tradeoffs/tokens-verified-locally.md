---
docqet: tradeoff
id: tokens-verified-locally
name: Issuers' tokens verified locally
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  The server checks the signature and claims of a token an issuer signed, from
  a browser or CI, against keys it holds, and never asks the issuer about it.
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

A [token of Docqet's own](tokens-only-for-what-acts-for-a-person.md) lasts far
longer, so the provider is asked about its person every hour.
