---
docqet: decision
id: what-a-capability-relies-on
name: What a capability relies on
kind: product
on: [capability:record-a-capability, capability:check-for-findings, capability:roll-up-exposure]
affects: [gap:personas-rest-on-prototypes]
question: >-
  Should a capability name the capabilities it relies on, so relying on one
  at a lower level can be checked, rather than only written as a gap?
---

Today nothing links one capability to another, so the gap is the only
record, and it names what it relies on only in its body. Nothing prompts
anyone to close it when those reach its level, or to write one when a new
reliance appears. Shared components can't stand in for the link: two
capabilities a component serves needn't rely on each other, and a third
party never shows there. Relying on a third party, such as a preview API,
can't be a link either, so its gap stays written by hand whatever the
answer.

If it should, the answer also says:

- Whether check reports an Alpha or later capability that relies on a lower
  one with no gap affecting `outcome:security/alpha/stable-dependencies`,
  and such a gap left once all it relies on has caught up.
- Whether the rated gap stays what exposure counts, or the gaps of what it
  relies on also show on it, as a component's do.
- Whether relying on another capability is always product intention, or
  sometimes only how it's built, as recording a persona relies on indexing.

Leaving it as it is costs nothing more while there's one such gap. A second,
or a gap left open after what it relies on was promoted, would be reason to
answer it.
