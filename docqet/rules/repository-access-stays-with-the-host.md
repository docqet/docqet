---
docqet: rule
id: repository-access-stays-with-the-host
name: Who can read a repository is never Docqet's to decide
uses: [concept:product, concept:evidence]
respects: [constraint:not-every-repository-readable]
why: >-
  Access to a repository is set by whoever owns it, where it's hosted.
  Deciding it again in Docqet would drift from theirs, and could show code to
  someone they never let in.
---

Docqet shows everything in Docqet to whoever can see the product: every
project's docs, and where each piece of evidence is in the code, whatever
repositories they can read. It never decides who may read a repository, and
never holds access to one on anyone's behalf. A repository's code shows only
when the reader's own access to it, where it's hosted, lets them read it.
Otherwise its evidence is a place they can't open.
