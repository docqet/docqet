---
docqet: capability
id: estimates
name: Estimates
description: >-
  Exalynt prepares estimates of what a project might take, and clients and
  prospects read them to see what each focus and the project would cost and
  take on every block type.
stability: beta
within: feature:buying-capacity
solves: [problem:budgeting-blind, problem:quoting-takes-a-long-sitting]
included-in: [initiative:mvp]
follows:
  - rule:focus-sizes-and-block-prices
  - rule:each-focus-has-its-own-pace
  - rule:discounts-apply-to-the-whole-project
  - rule:estimates-keep-their-original-prices
  - rule:estimates-record-their-author
  - rule:replacing-replaces-everything
  - rule:clients-read-only-their-own-estimates
  - rule:only-exalynt-writes-estimates
  - rule:engineers-work-on-supported-clients-estimates
  - rule:prospects-see-estimates-once-attached
  - rule:deleting-an-estimate-is-permanent
  - rule:estimates-are-for-organizations-or-prospects
  - rule:a-focus-belongs-to-one-estimate
uses: [concept:estimate, concept:capacity-block, concept:capacity-unit]
---

## Includes

- Clients see the pace each focus of an estimate is planned at, and any
  discounts off it.
- Clients download an estimate as a PDF.
- Engineers prepare and update estimates: focuses, such as new features or
  improvements to an existing system, each sized, planned at a pace and still
  priced on every block type, with an optional description and notes, and
  discounts off the whole project.
- Admins prepare and update estimates for any client organization, or for a
  prospect that isn't a client yet, with discounts off the whole project.
- Admins send a prospect their estimate as a PDF, and attach it to their
  organization once they sign up.
