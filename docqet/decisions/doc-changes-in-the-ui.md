---
docqet: decision
id: doc-changes-in-the-ui
name: Doc changes in the UI
kind: product
on: [capability:view-doc-changes]
impact: inconvenient
likelihood: possible
reach: some
question: >-
  Should Docqet's UI show how docs changed between commits too, for people
  who don't use the command line, such as product owners?
---

Today only `docqet diff` shows it, so a product owner who wants to know how
the docs changed asks an engineer. If the UI shows it, the answer also says
between which points: the last commit and the working tree, the main branch
and a change, or any two commits chosen there.
