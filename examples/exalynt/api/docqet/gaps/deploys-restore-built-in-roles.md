---
docqet: gap
id: deploys-restore-built-in-roles
name: Deploys restore built-in roles
kind: product
on: [capability:roles]
impact: damaging
likelihood: unlikely
reach: all
description: >-
  Each deploy puts back permissions taken off Admin, Member, Billing, and
  Administrator, and renaming one makes a new role under the old name. A role
  says so going by name alone, so a role of the other kind with one of those
  names says it too. That bites when an admin takes a permission off a
  built-in role, or renames one.
---
