---
docqet: gap
id: clashes-logged-as-unknown
name: Booking clashes logged as unknown errors
kind: technical
on: [component:bookings]
affects: [outcome:observability/beta/hears-of-errors]
impact: inconvenient
likelihood: possible
reach: all
description: >-
  `saveBooking` passes every database error up as it is, so a clash only the
  exclusion constraint caught is logged as an unknown failure, not as a double
  booking that was refused.
---

That kind of clash happens when two bookings for the same room arrive at once.
