---
docqet: tradeoff
id: features-solve-problems
name: Features solve problems, not capabilities
kind: product
on: [capability:record-a-feature, capability:record-a-capability]
description: >-
  A feature says which problems it solves, with how it solves each. A
  capability no longer says which problems it solves: that's worked out from
  its feature's claims.
benefit: >-
  A problem reads as an answer: the features solving it, each saying what
  it does about it, rather than a long list of capabilities from all over
  the product. Capabilities that only answer a problem together, such as
  recording, marking and viewing gaps, aren't each made to claim a problem,
  or reported as solving none, and the reason a part of the product exists
  is written once, where people think about it.
drawback: >-
  A claim without through counts every capability in its feature, so a
  capability that plays no part in that answer counts toward it unless
  through says otherwise. And through names capabilities from
  their feature, which is the one link written downward.
---

When an answer doesn't rely on all of the feature's capabilities, it also
names the ones it relies on.

## Why

Capabilities used to say which problems they solved. That put the link at
the wrong size. A problem such as "what was planned and what was built drift
apart" isn't solved by recording a gap, or by marking one in code, or by
viewing them: it's solved by having gaps at all, which takes all three. So
each capability claimed a share of problems it only solved together with
the others, View gaps claimed none and was reported as solving nothing, and
the Gaps feature showed a list of problems nobody had said it solved.

Measured in these docs before the change, no feature with more than one
capability had capabilities solving the same problems, and three of the
problems were solved by 9 to 14 capabilities each, from 6 to 9 features.
That spread didn't come from the problems. It came from asking each
capability for a share of them.

## What was weighed

- **Keeping the link on capabilities, and showing problems by feature.**
  That fixes how problems read, but not that each capability has to claim a
  share of a problem it only solves with others.
- **Moving the link to features with no way to narrow it.** Simplest to
  write, but a feature's capabilities don't always all play a part in each
  answer. Reservations' waitlist answers full nights turning guests away,
  and cancelling a booking plays no part in that. Counting every capability
  would have shown that problem as partly solved while its only answer is a
  draft.
- **A feature-level link a capability can override.** Two places to look
  for one fact, and a rule for which wins.

So a feature's claim relies on all its capabilities unless it names
others in through. A draft named in through holds the claim back until work
on it starts, since an answer that needs it isn't an answer yet.

## What stayed

Readiness still averages the capabilities it counts. We didn't make a
problem only as ready as its least ready part. That would have been a
different change, to how readiness is worked out everywhere, not just to
this link.
