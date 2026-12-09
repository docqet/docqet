---
docqet: rule
id: problem-never-names-product
name: A problem never names the software
kind: invariant
description: >-
  A problem's name, description and body name no screen, capability, feature
  or part of the software, so it stays true whatever solves it.
uses: [concept:problem]
---

Ask whether it would still be true if the software didn't exist. Nothing can
check this: it holds because people write it so, and reviewers look for it.
