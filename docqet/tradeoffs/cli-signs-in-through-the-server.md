---
docqet: tradeoff
id: cli-signs-in-through-the-server
name: The CLI signs in through the server
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  `docqet login` signs in through the server's own client at the provider.
  The server exchanges and renews the CLI's tokens with its client secret,
  rather than the CLI having a client of its own.
benefit: >-
  One client and one redirect address to register at the provider. A refresh
  token the CLI keeps can only be redeemed through the server.
drawback: >-
  Signing in needs a browser on the same machine, with no device-code
  sign-in, and the server has three routes that only pass requests on to the
  provider.
---

A client of the CLI's own, as kubelogin and gcloud have, would leave the
server out of it, but every server's admin would register two clients, and
the server would accept a second audience.

Look again when someone needs to sign in where there's no browser, through
the device-code grant.
