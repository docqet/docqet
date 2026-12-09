---
docqet: rule
id: applying-twice-changes-nothing
name: Applying a commit twice changes nothing
kind: invariant
description: >-
  Sending the server a commit it has already applied leaves its history as it
  was, so CI can retry, or send commits the server already has, without a
  mess.
---
