---
docqet: tradeoff
id: limited-tokens-can-leave
name: Limited tokens can leave an organization
kind: product
on: [capability:access-tokens]
description: >-
  A limited token can remove its user from one of its organizations, as their
  own session can.
drawback: >-
  A script can take its user out of an organization. That's within its limit,
  and acts on nothing else. It matters only if a script actually does.
---
