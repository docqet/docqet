---
docqet: tradeoff
id: limited-tokens-reach-their-users-record
name: Limited tokens still reach their user's record
kind: product
on: [capability:access-tokens]
description: >-
  A limited token still reaches its user's own record: it can read and change
  their profile, including updating it from the sign-in provider, and sees
  their platform role and applications.
drawback: >-
  A limited token reaches more than its organizations, though none of it
  reveals another organization. That matters only when a limited token leaks
  or its script misbehaves.
---
