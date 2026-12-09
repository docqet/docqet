---
docqet: rule
id: nested-projects-are-separate
name: A folder with a docqet.yaml of its own is another project
kind: invariant
description: >-
  A folder with a docqet.yaml of its own is another project, whose docs and
  annotations the folder above never reads, so one repository can hold several
  projects.
---
