---
docqet: tradeoff
id: limits-counted-from-invitations
name: Sending limits counted from invitation rows
kind: technical
on: [component:partnerships]
description: >-
  Sending limits are counted from the invitations themselves, not a limiter or
  a log of sends: the day's new invitations are a count of
  `client_invitations` rows created in the last 24 hours, revoked ones
  included, and a resend compares the row's `sent_at`, so nothing else is
  stored or run. That's why revoking sets `revoked_at` and blanks the address
  rather than deleting (migration 95): a deleted row would free up a slot, and
  the count needs no address.
drawback: >-
  Two invitations at the same moment can both pass the 50th, and the count is
  a rolling 24 hours, not a calendar day. That matters only when a partnership
  reaches the day's limit of 50 invitations.
---
