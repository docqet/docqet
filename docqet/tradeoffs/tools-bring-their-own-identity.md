---
docqet: tradeoff
id: tools-bring-their-own-identity
name: Tools that act for nobody bring their own identity
kind: product
on: [feature:authentication]
description: >-
  Docqet gives nothing to a tool that acts for nobody, such as CI. It gets in
  only with a short-lived token from an identity provider, CI or cloud the
  server trusts, and only if a rule lets it in.
benefit: >-
  There's no long-lived secret for a team to share, store, rotate or leak, and
  none that nobody owns. CI that already has an identity of its own needs
  nothing stored at all.
drawback: >-
  CI or a service with no identity of its own can't send states until it's
  given a client at the provider, or run somewhere that has an identity. At
  most it can act for one person, looking or changing feedback and updates.
  It's cut off by changing a rule, not one token at a time.
---
