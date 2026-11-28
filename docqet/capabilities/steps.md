---
docqet: capability
id: steps
name: Steps
description: >-
  Everyone sees which gap to close, decision to answer or capability to
  promote would raise the readiness of a capability, feature, area, product,
  persona or initiative most, in that order.
stability: prototype
within: feature:next-steps
solves: [problem:unclear-what-helps-most, problem:decisions-made-blind]
follows:
  - rule:drafts-claim-nothing
uses: [concept:readiness, concept:maturity, concept:exposure, concept:risk]
decisions:
  - topic: Promoting with a gap against the new level
    question: >-
      Promoting a capability whose gap breaks a claim the new level makes can
      lower its readiness, through exposure. Is that shown as one step,
      closing the gap and then promoting, or as the gap alone, with the
      promotion listed once it would help?
---

It answers one question for anyone looking at the software: what would make
this more ready? It's asked of whatever they're looking at, whether that's
one capability, a feature, an area, a project or the whole product, what
serves a persona, or an initiative, and the steps count the same
capabilities its readiness does.

It replaces what was shown as what's left everywhere: a list of every open
gap and decision says what's open, not what would help, and what's left
read as a finish line. Every open gap and decision is still listed with
what it's on.

It's not a finish line or a to-do list. Software that keeps growing is never
done, and readiness is a recommendation that people judge. Steps say
what could be done and what each would change. Whether any of it is worth
doing, and when to stop, is for people to decide.

## Includes

- Everyone sees, for each step, how much it would raise readiness,
  and whether it does that by lowering exposure or raising maturity.
- Promoting a capability to its next level is a step, raising
  maturity.
- Promoting every capability in a feature or an area to its next level is
  one step too, where that's more than one capability.
- Steps are grouped by kind: gaps to close, capabilities to promote and
  decisions to answer, gaps and decisions marked as they are everywhere
  else and promotions marked as a step up, and each kind most first. A
  promotion names its levels, each in its level's color.
- Steps are rolled up by part, one level below what's being looked at:
  a product's or project's areas; an area's, a persona's or an
  initiative's features; a feature's capabilities; and a capability's own
  steps. Where everything falls in one part, they're the next level down.
  An area's or a feature's gaps are one step, closing them all at once, and
  so are its decisions, answering them all, and its capabilities, promoting
  them all. One capability among many moves readiness little, so the
  higher up what's being looked at, the fewer and bigger the steps.
- A part with only one step of a kind shows that step, not a roll-up of
  one.
- A gap or decision that's the riskiest on capabilities in more than one
  part stays a step of its own, so it isn't hidden in any one.
- What a rolled-up step would add is worked out with all of it done at
  once, not added up, since steps overlap.
- Opening a rolled-up step looks into its part: its steps one level down,
  each adding what it adds to what was being looked at, so they read the
  same as the step that was opened, and anyone can follow what holds
  readiness down to the single steps that would raise it.
- Each step shows one figure, how much it would add, drawn on readiness
  now as a bar, with what it would add carried on from the end of it.
  Pointing at a step shows the bar as it would be with the step taken.
- Steps that would add less than 1% are folded away, still there for
  anyone who opens them.
- Closing the riskiest gap on a capability is a step, lowering
  exposure by the difference between it and the next riskiest gap or
  decision.
- Answering the riskiest rated open decision on a capability is an
  step too, lowering exposure the same way. It says what's at stake
  in the answer changing what people rely on, not something falling short,
  and what the answer becomes, such as a new gap, would count on its own. A
  decision with no ratings raises nothing, so it's never a step.
- A gap or decision that isn't the riskiest on any capability raises
  nothing yet, so it isn't listed until it is.
- One gap or decision that's the riskiest on several capabilities, such as
  one on a mechanism they're built on, or a decision on a feature or
  area, is one step, counting all of them.
- Each step says when it would move readiness into the next
  quarter, such as from Partial to Viable.
- In a list of capabilities, features or areas, each shows how much the
  step that would raise its readiness most would add.
- Each thing's steps are in one place where it's shown, with every gap and
  decision still open on it beside them. Elsewhere it shows only how much
  its biggest step would add, leading there.
- Seen by initiative, steps count only what's showing, as every other
  figure does.
- Something with nothing that would raise its readiness, such as a feature
  whose capabilities are all GA with no gaps, shows no steps, without
  saying it's done.
