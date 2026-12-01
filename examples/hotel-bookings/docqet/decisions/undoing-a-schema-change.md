---
docqet: decision
id: undoing-a-schema-change
name: Undoing a schema change
kind: technical
on: [mechanism:deployment]
affects: [outcome:reliability/ga/recovery, gap:migrations-only-go-forward]
question: >-
  Is restoring the night before's database enough to undo a release that
  changed the schema, or does every migration need a down step?
---
