---
docqet: rule
id: same-day-turnover
name: A stay can start on the day another ends
kind: invariant
description: >-
  A room can be booked from the day an earlier booking checks out, since
  guests leave by 11:00 and arrive from 15:00, which leaves time to clean it.
uses: [concept:booking, concept:room]
respects: [constraint:one-stay-a-room-a-night, constraint:rooms-cleaned-between-stays]
---

The two stays don't share a night, so this keeps to
[no double-booking](no-double-booking.md).
