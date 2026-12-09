---
docqet: gap
id: area-maturity-read-alone-skips-its-features
name: An area read on its own isn't averaged over its features
kind: product
on: [capability:work-out-maturity]
affects: [rule:roll-ups-weigh-by-level]
impact: inconvenient
likelihood: certain
reach: some
description: >-
  An area's or a project's maturity, read on its own, averages its
  capabilities rather than its features' bands, so the same area shows one
  maturity in the Overview and another on its own.
---

The Overview's area rows, and an area's own page, average its features,
each weighing what a capability in its band would, as the rule says. Read
on its own, as `docqet status --for area:<id>` and the readiness worked out
for it do, an area averages its capabilities, each by its level's weight.
In hotel-bookings, `area:guest-stays` is 69% mature in the Overview and in
`docqet status`'s areas, and 63% with `docqet status --for area:guest-stays`.
A project read on its own, as in the Overview's and `docqet status`'s rows
by project, averages its capabilities the same way.

Closing it also needs an answer to what the rule doesn't say: whether
something narrower than an area, such as an area's capabilities a persona
uses, averages its features too, or stays weighted by capability, as a
persona's and an initiative's maturity are now.
