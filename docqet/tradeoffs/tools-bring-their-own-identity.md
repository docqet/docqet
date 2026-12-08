---
docqet: tradeoff
id: tools-bring-their-own-identity
name: Tools bring their own identity
kind: product
on: [feature:authentication]
description: >-
  Docqet gives tools no tokens or secrets. A tool gets in only with a
  short-lived token from an identity provider, CI or cloud the server
  trusts, and only if a rule lets it in.
benefit: >-
  There are no long-lived secrets to hand out, store, rotate or leak, and
  Docqet keeps no credentials. CI that already has an identity of its own
  needs nothing stored at all.
drawback: >-
  A tool with no identity of its own, such as a script on someone's machine
  or a service that can't present one, can't get in until it's given a
  client at the provider or run somewhere that has an identity. Tools are
  cut off by changing a rule, not one token at a time.
---
