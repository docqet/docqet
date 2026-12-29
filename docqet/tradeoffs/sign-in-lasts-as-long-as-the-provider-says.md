---
docqet: tradeoff
id: sign-in-lasts-as-long-as-the-provider-says
name: A browser's sign-in lasts as long as the provider says
kind: product
on: [feature:authentication]
description: >-
  The server keeps no record of who's signed in from a browser. Each request
  carries the identity provider's own proof of sign-in, which the server checks
  and then forgets.
benefit: >-
  Nothing is stored about people who only read in a browser. Someone removed at
  the provider loses the server as soon as their current sign-in runs out,
  usually within the hour.
drawback: >-
  Nobody can end a browser's sign-in from the server: signing out forgets it in
  that browser, but a copy someone took keeps working until it runs out. How
  long it lasts is set at the provider, not on the server.
---
