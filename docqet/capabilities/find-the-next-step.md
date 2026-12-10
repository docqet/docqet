---
docqet: capability
id: find-the-next-step
name: Find the next step
description: >-
  Everyone sees which gap to close, decision to answer or capability to
  promote would raise the readiness of a capability, feature, area, product,
  persona or initiative most, in that order.
stability: prototype
within: feature:readiness
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
included-in: [initiative:mvp]
follows:
  - rule:drafts-claim-nothing
  - rule:roll-ups-come-from-capabilities
  - rule:promoting-raises-readiness
  - rule:lowering-risk-raises-readiness
uses: [concept:readiness, concept:maturity, concept:exposure, concept:risk]
---

It answers one question for anyone looking at the software: what would make
this more ready? It's asked of whatever they're looking at, whether that's
one capability, a feature, an area, a project or the whole product, what
serves a persona, or an initiative, and the steps count the same
capabilities its readiness does.

Steps are one at a time, from where things stand. Everything between
something and 100% is [seeing the way to full readiness](see-the-way-to-ready.md).
Every open gap and decision is still listed with what it's on.

It's not a finish line or a to-do list. Software that keeps growing is never
done, and readiness is a recommendation that people judge. Steps say
what could be done and what each would change. Whether any of it is worth
doing, and when to stop, is for people to decide.

## Includes

- Everyone sees, for each step, how much it would raise readiness,
  and whether it does that by lowering exposure or raising maturity.
- Promoting a capability to its next level is a step, raising
  maturity by what the outcomes its new level expects earn, less what's
  open on it takes. It always adds something.
- Closing a gap or answering a decision raises maturity by the outcomes it
  leaves unmet, and lowers exposure by what a rated one puts at stake.
- Promoting every capability in a feature or an area to its next level is
  one step too, where that's more than one capability.
- Every step is one of three kinds, named and marked the same wherever it
  shows, so it's clear what would be done: a Promotion, marked as a step
  up; a Gap; or a Decision, gaps and decisions marked as they are
  everywhere else. A list of every step groups them by kind, under the
  kind's name, each kind most first. A promotion names its levels, each in
  its level's color, and a gap whether it's a product or a technical gap.
- Where kinds are mixed, such as the few biggest steps, each step shows
  only what's needed to choose between them: its kind, what it's about,
  and how much it would add. What it's about is the capability it promotes
  and the level it would reach, the gap or decision, or the part it rolls
  up. The rest, such as what a gap is on, shows when it's pointed at.
- Steps are rolled up by part, one level below what's being looked at:
  a product's or project's areas; an area's, a persona's, a problem's, a
  constraint's or an initiative's features; a feature's capabilities; and a capability's own
  steps. Where everything falls in one part, they're the next level down.
  An area's or a feature's gaps are one step, closing them all at once, and
  so are its decisions, answering them all, and its capabilities, promoting
  them all. One capability among many moves readiness little, so the
  higher up what's being looked at, the fewer and bigger the steps.
- A part with only one step of a kind shows that step, not a roll-up of
  one.
- A gap or decision on capabilities in more than one part stays a step of
  its own, so it isn't hidden in any one.
- What a rolled-up step would add is worked out with all of it done at
  once, not added up. Promotions of different capabilities add up exactly;
  gaps and decisions overlap.
- Opening a rolled-up step looks into its part, under the step: its steps
  of that kind one level down, each adding what it adds to what was being
  looked at, so they read the same as the step that was opened, and anyone
  can follow what holds readiness down to the single steps that would
  raise it.
- Looking into a part never leaves what was being looked at: its steps
  open in place, and a part opened among them opens the same way, so
  however far down anyone looks, nobody loses their place.
- Where a step is, the part it rolls up or what its gap or decision is
  on, leads to that thing.
- Each step shows one figure, how much it would add, drawn on readiness
  now as a bar, with what it would add carried on from the end of it.
  Pointing at a step shows the bar as it would be with the step taken,
  and pointing at its figure says readiness now and with the step taken.
- Steps that would add less than 1% are folded away, still there for
  anyone who opens them.
- Closing a gap is a step, taking its risk out of the exposure of every
  capability it's on.
- Answering a rated open decision is a step too, lowering exposure the same
  way. It says what's at stake in the answer changing what people rely on,
  not something falling short, and what the answer becomes, such as a new
  gap, would count on its own. A decision with no ratings is a step only
  where it leaves an outcome unmet.
- Every gap and decision on a started capability raises something, however
  little. Only one that counts on drafts alone, or a decision with no
  ratings that leaves no outcome unmet, isn't listed.
- One gap or decision on several capabilities, such as one on a mechanism
  they're built on, or a decision on a feature or area, is one step,
  counting all of them.
- Each step says when it would move readiness into the next
  quarter, such as from Partial to Viable.
- A gap or decision says how much closing or answering it would add to the
  readiness of each thing it's in, from each capability it's on up to the
  product, since the same step adds a different amount to each.
- In a list of capabilities, features or areas, each shows how much the
  step that would raise its readiness most would add.
- Each thing's steps are in one place where it's shown, with every gap and
  decision still open on it beside them, and the whole product's are on
  its overview. Elsewhere it shows only how much its biggest step would
  add, leading there.
- Seen by initiative, steps count only what's showing, as every other
  figure does.
- Something with nothing that would raise its readiness, such as a feature
  whose capabilities are all GA with no gaps, shows no steps, without
  saying it's done.
