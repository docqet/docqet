---
docqet: capability
id: point-code-at-docs
name: Point code at docs
description: >-
  Engineers point code, tests and config at the rules, capabilities,
  mechanisms and components they implement or verify, with a comment, so
  each becomes evidence.
stability: prototype
within: feature:annotations
used-by: [persona:engineer, persona:product-engineer]
included-in: [initiative:mvp]
follows: [rule:client-code-stays-with-the-client]
uses: [concept:annotation, concept:evidence]
---

Where each thing that follows a rule keeps to it in code of its own,
engineers say which a place is about, so a check of one isn't taken for a
check of the rest.

Each place is recorded as its file and the lines of what it's on, never the
code there, so no code leaves the repository with the docs. Whatever shows
the code reads it from the repository, at that commit, from where
[the project says its files can be read](../concepts/project.md#where-its-files-can-be-read).
Without access to the repository, a place is its file and its lines.
