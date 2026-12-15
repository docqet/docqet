---
docqet: mechanism
id: deployment
name: Deployment
description: >-
  How a change gets from the main branch to the hotel's server, and back off
  it again.
follows: [rule:migrations-keep-the-old-release-working]
meets:
  - outcome:reliability/beta/undo-release
  - outcome:observability/alpha/see-errors
---

Every merge to `main` builds one container image, tagged with the commit, and
deploys it. Rolling back deploys the previous tag. Migrations run before the
new image starts, from `db/migrations/`, in filename order.
