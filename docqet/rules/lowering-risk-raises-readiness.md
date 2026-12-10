---
docqet: rule
id: lowering-risk-raises-readiness
name: Lowering risk raises readiness
kind: invariant
description: >-
  With nothing else changed, closing a gap, answering a decision or rating
  one lower raises the readiness of everything it counts on, and lowers their
  exposure when it's rated.
uses: [concept:readiness, concept:exposure, concept:risk]
---

It always raises it by some amount, however small, before rounding: every
risk takes only part of what's left, one at 100 included, and an outcome it
leaves unmet is earned once it's closed. Accepting a gap as a tradeoff
counts as closing it. When an answer becomes something new, such as a gap,
something else has changed.

A GA capability earning 100% with gaps at 50 and 20 is 73% ready. Closing
the 20 makes it 75%, and closing the 50 makes it 96%. Beside a gap at 100,
closing a gap at 50 still adds 0.25 points.
