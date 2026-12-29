---
docqet: capability
id: read-updates
name: Read updates
description: >-
  People using an app see what's changed in it, latest first, and whether
  there's anything they haven't read, without leaving the app.
stability: prototype
within: feature:updates
used-by: [persona:end-user]
follows:
  - rule:only-published-updates-show
  - rule:only-updates-reach-users
  - rule:an-update-is-read-once
  - rule:users-never-know-of-docqet
uses: [concept:update, concept:release]
---

They follow updates by the day they came out, where those of a release are
shown together under its name, or look at one release to see all that came in
it.

Dates and times are in the reader's own time zone, and each can be seen in full
with that time zone named.

What someone has read is remembered where they read it, so on another device
it's unread again.
