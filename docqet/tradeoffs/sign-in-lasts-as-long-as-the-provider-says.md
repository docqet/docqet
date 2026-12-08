---
docqet: tradeoff
id: sign-in-lasts-as-long-as-the-provider-says
name: A sign-in lasts as long as the provider says
kind: product
on: [feature:authentication]
description: >-
  The server keeps no record of who's signed in. Each request carries the
  identity provider's own proof of sign-in, which the server checks and then
  forgets.
benefit: >-
  Nothing about people or their sign-ins is stored on the server. Someone
  removed at the provider loses the server as soon as their current sign-in
  runs out, usually within the hour.
drawback: >-
  Nobody can end a sign-in from the server: signing out forgets it on one
  browser or device, but a copy someone took keeps working until it runs
  out. How long a sign-in lasts is set at the provider, not on the server.
---
