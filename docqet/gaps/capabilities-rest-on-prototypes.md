---
docqet: gap
id: capabilities-rest-on-prototypes
name: Capabilities rest on Prototype capabilities
kind: product
on: [capability:record-a-capability]
affects: [outcome:security/alpha/stable-dependencies]
impact: inconvenient
likelihood: possible
reach: most
description: >-
  Recording a capability rests on capabilities still at Prototype, so how a
  capability is written down can change under it until those settle.
---

Recording a capability relies on
[indexing a project](../capabilities/index-a-project.md),
[checking for findings](../capabilities/check-for-findings.md) and
[writing docs beside the code](../capabilities/write-docs.md). It closes as
each of them reaches Alpha.
