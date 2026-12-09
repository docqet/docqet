---
docqet: rule
id: repository-access-stays-with-the-host
name: Who can read a repository is never Docqet's to decide
kind: authority
description: >-
  Only a repository's owner, where it's hosted, decides who can read it.
  Docqet never decides it again, and never holds access to one on anyone's
  behalf.
uses: [concept:product, concept:evidence]
respects: [constraint:not-every-repository-readable]
---

Docqet shows everything in Docqet to whoever can see the product: every
project's docs, and where each piece of evidence is in the code, whatever
repositories they can read. A repository's code shows only when the reader's
own access to it, where it's hosted, lets them read it. Otherwise its
evidence is a place they can't open. Deciding access again in Docqet would
drift from the owner's, and could show code to someone they never let in.
