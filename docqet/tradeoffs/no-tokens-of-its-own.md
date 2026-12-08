---
docqet: tradeoff
id: no-tokens-of-its-own
name: No tokens of Docqet's own
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  Docqet issues no tokens, API keys or JWTs of its own. Everything it accepts
  was signed by an OIDC issuer.
benefit: >-
  No signing key or token store to keep secret, rotate or leak, and no Docqet
  credential that outlives someone's removal at the provider.
drawback: >-
  Every way in depends on an OIDC issuer. The CLI has to renew short-lived
  tokens through the server, and a tool with no OIDC identity has no way in.
---

Two alternatives were weighed and rejected:

- **API keys or personal tokens attached to people** outlive their removal
  at the provider until they expire, and need a table of people and keys.
- **JWTs Docqet signs** need a key to manage, and still need stored state to
  be revoked, which leaves them no better than sessions.

Look again if a provider's refresh tokens prove too short-lived for agents,
or someone needs a key limited to reading.
