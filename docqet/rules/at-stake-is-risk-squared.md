---
docqet: rule
id: at-stake-is-risk-squared
name: What a risk puts at stake is its score squared
kind: formula
description: >-
  The share of something a risk puts at stake is (score ÷ 100)², at most the
  share at 99.5, so a few serious risks weigh far more than many small ones,
  and none takes everything.
uses: [concept:risk, concept:exposure]
---

20 puts 4% at stake, 50 puts 25%, 70 puts 49%, and 100 counts as 99.5, so it
puts 99% at stake rather than all of it. Readiness shows what matters instead
of sinking under minor gaps, and what's left still moves when anything else
changes. An exposure is a share at stake put back on risk's scale, as
100 × √share, so it reads as a risk does: 99% reads 100.
