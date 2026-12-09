---
docqet: rule
id: readiness-is-maturity-less-at-stake
name: Readiness is maturity less what's at stake
kind: formula
description: >-
  Readiness is maturity × (1 − share at stake), so it reads as how far along
  something is, less what its known problems could cost those relying on it.
uses: [concept:readiness, concept:maturity, concept:exposure]
---

```text
readiness = maturity × (1 − share at stake)
```

Both are worked out from the same started capabilities, and the result is
rounded to a whole percentage. Its band is the quarter it falls in:
unready from 0%, partial from 25%, viable from 50% and ready from 75%.

A capability 54% mature with 23% at stake is 54% × 77% ≈ 42% ready, partial.
