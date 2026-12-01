---
docqet: tradeoff
id: accepted-agreements-outlive-their-user
name: Accepted agreements kept after their user is deleted
kind: technical
on: [component:agreements]
description: >-
  Accepted agreements outlive their user: deleting a user clears `user_id` on
  their accepted ones (migration 91) and keeps their PDFs, since the PDF is
  the record of what was agreed.
drawback: >-
  A deleted person's name and email stay in those PDFs and rows. That matters
  when a user who accepted an agreement is deleted.
---
