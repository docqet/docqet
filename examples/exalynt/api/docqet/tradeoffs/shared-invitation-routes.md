---
docqet: tradeoff
id: shared-invitation-routes
name: Invitation routes shared, with stable copies beside
kind: technical
on: [component:organizations]
description: >-
  `GET /invitations` and `POST /invitations/{id}/accept` stay shared, with
  stable organization-only copies beside them: they also serve invitations to
  work with Exalynt and to manage a partnership, whose shape is still
  settling, so the stable contract for organizations is
  `/users/me/organization-invitations`.
drawback: >-
  There are two ways to list and accept an organization's invitation, and
  onboarding reads both listings.
---
