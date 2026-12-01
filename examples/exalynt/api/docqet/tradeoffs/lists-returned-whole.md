---
docqet: tradeoff
id: lists-returned-whole
name: Lists returned whole, not paged
kind: technical
on: [component:organizations]
affects: [outcome:efficiency/beta/bounded]
description: >-
  Members, invitations, and `GET /v1/clients` are returned whole, not paged:
  an organization is sized for tens of members and Exalynt for tens to
  hundreds of clients.
drawback: >-
  The last-manager check reads every member and organization role on each
  removal and role change. That gets slow only once an organization grows well
  beyond tens of members.
---
