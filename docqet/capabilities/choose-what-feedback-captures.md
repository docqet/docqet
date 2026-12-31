---
docqet: capability
id: choose-what-feedback-captures
name: Choose what feedback captures
description: >-
  Each app's team chooses what's kept with feedback beyond what the user says,
  such as an ID, their email, the details of an error or the app's version, and
  what the user is asked before it's sent.
stability: alpha
within: feature:feedback
used-by: [persona:engineer, persona:product-engineer]
follows:
  - rule:only-chosen-details-kept
  - rule:emails-and-errors-sent-knowingly
  - rule:emails-and-errors-need-sign-in
uses: [concept:feedback, concept:project]
---

## Includes

- For the email and for an error's details, each on its own, they choose whether
  users are asked, and whether the answer starts as yes, or it's always sent.
- Unless they choose otherwise, a user has to say yes to being emailed. An
  error's details start as yes after something breaks, and as no on any other
  issue.
- They say what else to take out of an error's details before it's sent, beyond
  IDs and email addresses.
