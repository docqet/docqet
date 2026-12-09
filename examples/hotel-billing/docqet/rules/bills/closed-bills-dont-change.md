---
docqet: rule
id: closed-bills-dont-change
name: A closed bill can't change
kind: lifecycle
description: >-
  Nothing can be charged or paid on a closed bill.
uses: [concept:bill, concept:charge, concept:payment]
---

A charge that arrives after the guest has left goes on a new bill for the same
stay.
