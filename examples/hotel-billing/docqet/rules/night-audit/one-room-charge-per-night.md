---
docqet: rule
id: one-room-charge-per-night
name: A guest is charged once a night for their room
kind: invariant
description: >-
  Each guest in the hotel is charged for their room once for each night, even
  if the night audit is started more than once.
uses: [concept:business-day, concept:charge]
---
