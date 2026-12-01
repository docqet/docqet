---
docqet: capability
id: client-agreements
name: Client agreements
description: >-
  A client organization's Admin reads and accepts its Client Agreement on its
  behalf, before anyone can use the portal for it.
stability: beta
within: feature:agreements
solves: [problem:vendor-terms-hard-to-find]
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
uses: [concept:agreement, concept:organization]
---

## Includes

- Members and Billing see that an Admin has to accept the Client Agreement
  first, and switch to another organization meanwhile.
- Everyone in the organization sees its accepted Client Agreements, who accepted
  each and when, and opens each as the PDF made when it was accepted, to read,
  print, or download.
- Clients are told if another Admin accepted it while they were reading, or
  their role changed so they no longer can, and see the organization as it is
  now instead.

## Success

- Every organization working in the portal has a Client Agreement in effect,
  accepted by one of its Admins without help, and everyone in it can open the
  copy they accepted.
