---
docqet: mechanism
id: deployment
name: Deployment
description: >-
  How a change gets from the main branch to the hotel's server, and back off
  it again.
meets:
  - outcome:reliability/beta/undo-release
  - outcome:observability/alpha/see-errors
gaps:
  - id: migrations-only-go-forward
    name: Migrations have no down step
    affects:
      - outcome:reliability/ga/recovery
    impact: damaging
    likelihood: possible
    reach: all
    description: >-
      Migrations have no down step, so undoing a release that changed the
      schema means restoring the database from the night before.
tradeoffs:
  - id: migrations-before-start
    name: Migrations run while the old release serves
    description: >-
      Migrations run before the new image starts, while the old one is still
      serving, rather than stopping the app for each release.
    benefit: Releases don't take the front desk offline.
    drawback: >-
      The running code has to work with the new schema for a minute, so a
      column is added a release before it's used, and removed a release after
      the code stops reading it.
decisions:
  - id: second-instance
    topic: Second instance
    question: >-
      Once there's a second server, do releases switch over all at once,
      or one server at a time?
  - id: undoing-a-schema-change
    topic: Undoing a schema change
    question: >-
      Is restoring the night before's database enough to undo a release that
      changed the schema, or does every migration need a down step?
    affects:
      - outcome:reliability/ga/recovery
      - mechanism:deployment#migrations-only-go-forward
---

Every merge to `main` builds one container image, tagged with the commit, and
deploys it. Rolling back deploys the previous tag. Migrations run before the
new image starts, from `db/migrations/`, in filename order.
