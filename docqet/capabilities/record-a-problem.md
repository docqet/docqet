---
docqet: capability
id: record-a-problem
name: Record a problem
description: >-
  People record each problem in the words of those who have it, naming the
  personas who feel it and never naming the software.
stability: alpha
within: feature:problems
used-by: [persona:engineer, persona:product-engineer, persona:product-owner]
included-in: [initiative:mvp]
follows: [rule:problem-never-names-product]
uses: [concept:problem]
depends-on: [capability:index-a-project]
---

What a problem doc holds, and every rule about it, is the
[problem](../concepts/problem.md) concept. What every doc keeps to is
[writing docs beside the code](write-docs.md).
