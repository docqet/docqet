---
docqet: capability
id: record-a-capability
name: Record a capability
description: >-
  People record each capability, named with a verb phrase, in its feature,
  with its level, the personas who use it, the rules and constraints it
  follows, what it depends on and the initiatives it's in.
stability: alpha
within: feature:capabilities
used-by: [persona:engineer, persona:product-engineer, persona:product-owner]
included-in: [initiative:mvp]
uses: [concept:capability, concept:stability-level]
depends-on: [capability:index-a-project]
---

Who uses it are the personas who take its action themselves. Someone who
only gets its result is served by it, and one the software runs names none. Who it
serves is still worked out, from the problems its feature solves through it.

What a capability doc holds, and every rule about it, is the
[capability](../concepts/capability.md) concept. What every doc keeps to is
[writing docs beside the code](write-docs.md).
