---
docqet: tradeoff
id: balance-worked-out-on-read
name: Balance summed on read, not stored
kind: technical
on: [component:ledger]
affects: [outcome:efficiency/beta/bounded]
description: >-
  A bill's balance is added up from its lines every time it's asked for, not
  stored on the bill.
benefit: >-
  The balance can never disagree with the lines, and there's nothing to keep
  in step when a line is added.
drawback: >-
  Opening a bill gets slower as lines are added to it, which shows once a bill
  grows to thousands of lines, as on a long company stay.
---
