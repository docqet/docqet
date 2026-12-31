---
docqet: capability
id: give-feedback
name: Give feedback
description: >-
  People using an app say what's broken, missing or good in their own words,
  adding pictures or documents if they help, without leaving what they're
  doing. Where they were goes with it.
stability: prototype
within: feature:feedback
used-by: [persona:end-user]
follows:
  - rule:feedback-from-the-team-or-its-apps
  - rule:feedback-needs-no-sign-in
  - rule:users-never-know-of-docqet
  - rule:giving-feedback-shows-nothing
  - rule:only-chosen-details-kept
  - rule:what-goes-with-feedback-can-be-seen
  - rule:emails-and-errors-sent-knowingly
uses: [concept:feedback]
---

## Includes

- When part of the app breaks, they say what they were doing, and what broke goes
  with it. They can send that alone, with nothing to say.
- They send the technical details of any other issue too, where the app offers
  it.
- They say they can be emailed about it, where the app offers it, at the address
  the app has for them or another.
