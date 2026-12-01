---
docqet: tradeoff
id: prices-copied-onto-estimate
name: Prices copied onto the estimate when made
kind: technical
on: [component:estimates]
description: >-
  Prices are copied onto the estimate when it's made, so a client's estimate
  doesn't change when prices do. Every response returns the copy as
  `capacity_prices`, and the console and portal price from it.
drawback: >-
  A capacity type added later only reaches estimates made after it's recorded.
---
