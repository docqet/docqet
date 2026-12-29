---
docqet: tradeoff
id: cli-signs-in-through-the-server
name: The CLI signs in through the server
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  The CLI sends the person to the server's own page, which signs them in with
  the server's client at the provider and gives the CLI a token of Docqet's.
benefit: >-
  One client and one redirect address to register at the provider, and the
  provider's tokens never leave the server.
drawback: >-
  Signing in needs a browser on the same machine, with no device-code sign-in.
  A script on a machine without one needs a token made on another.
---

`docqet login` and `docqet token create` both work this way. A client of the
CLI's own, as kubelogin and gcloud have, would leave the
server out of it, but every server's admin would register two clients, and
the server would accept a second audience.

Look again when someone needs to sign in where there's no browser. The server
could show a code to type in, without the provider needing to support it.
