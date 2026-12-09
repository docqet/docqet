---
docqet: rule
id: late-cancellation-fee
name: A late cancellation costs the first night
kind: consequence
description: >-
  A booking cancelled less than 48 hours before check-in is refunded all but
  its first night, since the room usually can't be rebooked so late.
uses: [concept:booking]
---

A booking cancelled exactly 48 hours before check-in is refunded in full, as
[free cancellation](free-cancellation-window.md) says.
