---
docqet: tradeoff
id: whole-files
name: Whole files, not just their annotations
kind: product
on: [capability:write-docs, capability:index-a-project]
description: >-
  Nothing is read from a file the project leaves out, or from anything in a
  folder it leaves out: neither docs nor annotations, rather than only its
  annotations being ignored.
benefit: >-
  It works as `.gitignore` and `.dockerignore` do, so there's nothing new to
  learn about what it means, and files that mention Docqet without being
  about the project, such as docs that show example annotations, aren't read
  as its own.
drawback: >-
  A file can't be a Docqet doc and have example annotations ignored, which
  only matters to a doc that teaches annotations.
---
