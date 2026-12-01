---
docqet: capability
id: engineer-agreements
name: Engineer agreements
description: >-
  Engineers read and accept the Engineer Agreement Exalynt sends them, with
  its Commercial Terms, before they work in the console.
stability: beta
within: feature:agreements
solves:
  - problem:new-engineer-unsure-ready-or-paid
  - problem:taking-on-work-blind
included-in: [initiative:mvp]
follows:
  - rule:engineer-agreement-follows-the-invitations-terms
  - rule:an-engineer-agreement-can-have-no-commercial-terms
  - rule:acceptance-puts-an-agreement-in-effect
  - rule:new-terms-wait-for-acceptance
  - rule:a-newer-agreement-replaces-one-waiting
  - rule:only-the-waiting-agreement-is-accepted-once
  - rule:a-new-organization-is-offered-the-client-agreement
  - rule:who-accepts-a-client-agreement
  - rule:manager-accepts-the-partner-agreement
  - rule:reading-the-partner-agreement-before-accepting
  - rule:accepted-agreements-never-change
  - rule:accepted-agreements-outlive-their-partys-account
  - rule:agreements-stay-private
uses: [concept:agreement]
---

## Includes

- Engineers see their accepted Engineer Agreements, which one is in effect, and
  its terms, and open each accepted one as the PDF made when it was accepted, to
  read, print, or download.
- Engineers see a newer Engineer Agreement waiting for them, read it in full,
  and accept it.
- Engineers are told if the one they're accepting was replaced or already
  accepted while they read it, and read what's waiting now instead.

## Success

- Every engineer working in the console has an Engineer Agreement in effect,
  reads and accepts a new one without help, and is paid by the terms they
  accepted.
