---
docqet: capability
id: view-constraints
name: View constraints
description: >-
  Everyone sees the rules from outside that the software must keep to,
  which nobody deciding the product's rules can change, such as laws,
  contracts and facts.
stability: prototype
within: feature:constraints
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
uses: [concept:constraint]
---

They're read as the product's own rules are: where each comes from and the
documents it cites, the problems each bounds, how many things keep to each,
the capabilities that follow it, each with how it stands on it, and the
rules, mechanisms and components that respect it, and the known gaps that
say one isn't held yet. The constraints nothing keeps to yet, and those a
problem's solution doesn't say it keeps to, are shown as such.
