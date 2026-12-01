---
docqet: gap
id: team-changes-can-overbook
name: Team changes can overbook a week
kind: product
on: [capability:scheduling]
affects: [rule:weeks-are-never-overbooked]
impact: inconvenient
likelihood: unlikely
reach: few
description: >-
  Team changes aren't checked against bookings, so a week can end up
  overbooked after it was booked. The admin's overview flags it only across
  all of Exalynt, not per team, and nothing else happens. An engineer offering
  less takes blocks out instead.
---
