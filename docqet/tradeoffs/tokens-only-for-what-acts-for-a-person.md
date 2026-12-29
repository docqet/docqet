---
docqet: tradeoff
id: tokens-only-for-what-acts-for-a-person
name: Docqet's own tokens act only for a person
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  Docqet issues a token only to act for someone who signed in at the identity
  provider, and asks the provider about them every hour it's used. No token
  belongs to a project, a team or nobody.
benefit: >-
  A tool can be limited to looking, and cut off on its own at once, while no
  token outlives its person's removal at the provider the way an API key
  would.
drawback: >-
  The server keeps a table of tokens, with who each acts for and the
  provider's refresh token, encrypted, and calls the provider while it's
  answering requests. A tool that acts for nobody and has no OIDC identity has
  no way in.
---

Three alternatives were weighed and rejected:

- **Issuing none** is how it was. The command line held the provider's own
  tokens, which let whoever has them do everything, and couldn't be ended from
  the server.
- **API keys nobody owns** go on working after whoever made them leaves. CI,
  their usual reason, already [has an identity](tools-bring-their-own-identity.md).
- **JWTs Docqet signs** need a key to manage, and still need stored state to
  be cut off.

The [key an app sends feedback with](app-keys-are-public.md) isn't a token.
Whoever runs the server makes it up and writes it in the configuration file,
it's public, and it lets nobody in: it only says which app feedback is from.

Look again if a tool that acts for nobody has nowhere to get an identity from.
