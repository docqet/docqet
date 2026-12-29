---
docqet: tradeoff
id: pipelines-say-whats-live
name: Pipelines say what's live
kind: product
on: [capability:publish-an-update]
description: >-
  Docqet learns that a change is live only when the pipeline that deployed it
  says so, rather than working it out from what's been merged.
benefit: >-
  An update never tells users of a change that's merged but not deployed, and
  each team chooses what live means, such as after a trial with a few users.
drawback: >-
  Every app's pipeline needs a step of its own for it, and the team can't see in
  Docqet why an update is still waiting, only in the pipeline.
---

The team chose this over having the server decide. Two alternatives were
weighed:

- **Live once it's merged**, from the states the main branch's pipeline already
  sends. It needs no step of its own. But a deploy can come later, or fail, and
  sending states only after a deploy would hold the docs back too.
- **Every draft whose change is live**, with nothing to mark. It's less to do,
  but a draft still being worded, or a change shipped switched off, would reach
  users by accident.

What it gives up is made smaller by the mark: only an update someone chose to
publish this way waits on the pipeline, and anyone can still publish it by hand.

Look again if updates are often left waiting without anyone noticing.
