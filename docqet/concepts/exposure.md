---
docqet: concept
id: exposure
name: Exposure
description: >-
  How much the known problems on a feature, an area, a project, an
  initiative, or what a persona uses could cost the people relying on it:
  risk for the whole thing, scored and banded as risk is.
confused-with:
  - concept: "concept:risk"
    summary: >-
      what's at stake in one gap or decision, from 0 to 100, with a verdict. Exposure is about the whole, on the same scale and with the same verdicts, led by the riskiest gap or decision on each capability.
  - concept: "concept:maturity"
    summary: >-
      how far along the same capabilities are.
  - concept: "concept:readiness"
    summary: >-
      maturity less what's at stake, with its steps.
  - concept: "concept:stability-level"
    summary: >-
      how much you can depend on one capability, as declared. Exposure never changes it.
---

It's how much the known problems here could cost the people relying on it:
aggregated [risk](risk.md), the gaps and rated decisions still open on some
capabilities, scored together. It's like risk in every other way: a score
from 0 to 100 on the same scale, never a percentage, banded by the same
verdicts and shown the same way, with its bars and its score. Nobody writes
it down. It's to [risk](risk.md) what [maturity](maturity.md) is to
stability: one capability's level, or one gap's or decision's risk, is about
a part, and maturity and exposure are about the whole. It isn't their
stability, which is declared. [Readiness](readiness.md) takes each
capability's share at stake off what it earns.

## How it's worked out

A capability's exposure is led by the riskiest gap or rated decision on it:
its own gap, one on its feature or area, on what it's built on, or, for a
decision, on a persona it serves, a problem it solves or a constraint that
bears on it. Each puts its [share at stake](risk.md#whats-at-stake), its
risk squared, a risk of 100 counting as 99.5. As
[the riskiest leads](../rules/riskiest-leads-exposure.md) says, the
riskiest's verdict is the capability's band, and the top of that band is the
most it can have at stake. Every gap and rated decision on it, the riskiest
included, takes its share of what's left of that band. Several
capabilities' shares are averaged, each weighed by what its level declares,
as [risk weighs more on more stable work](../rules/risk-weighs-more-on-stable-work.md)
says, and the exposure is that share back on risk's scale:

```text
a capability's share  = top of its band × (1 − Π (1 − each one's share ÷ top))
the share at stake    = Σ (declared × each capability's share) ÷ Σ declared
exposure              = 100 × √(the share at stake)
```

The top of `acceptable` is the share at 32.5, of `tolerable` at 66.5, and of
`unacceptable` all of it, so it never rounds into the next verdict, and
scores are taken unrounded. What each level declares is Prototype 15,
Alpha 35, Beta 60 and GA 100. A capability with no gaps and no rated
decisions has none. A decision with no ratings never counts. Drafts don't
count.

- **It's never in a worse verdict than the riskiest.** Every gap acceptable
  is an acceptable exposure, however many there are, since a verdict says
  whether it's OK to leave what's open.
- **One alone is its own score.** A capability with one gap open is exposed
  to that gap's risk.
- **Every one counts, within the band.** Closing any of them lowers it, as
  [lowering risk raises readiness](../rules/lowering-risk-raises-readiness.md)
  says: a gap at 50 with another at 20 is 52, and 50 once the 20 is closed.
  Closing the riskiest can lower it a lot, down to the next riskiest's band.
- **Risk counts for more on more stable work.** A GA capability weighs 100
  to a Prototype's 15, since more people rely on it, and meeting an outcome
  never changes it.

Which capabilities count, as
[a roll-up is worked out from its capabilities alone](../rules/roll-ups-come-from-capabilities.md)
says:

- **A feature's** comes from its capabilities, each counted once.
- **An area's** comes from the capabilities in its features.
- **A project's**, or a product's, comes from every capability showing.
- **What a persona uses** comes from the capabilities they use.
- **An [initiative's](initiative.md)** comes from the
  capabilities that list it. Showing one narrows every capability showing to
  its own, the way choosing projects does.

### Gaps and decisions together

A gap and a rated decision are scored the same way, so they combine as they
are. They're read differently, though. A gap's risk is what's at stake while
something falls short. A decision's is what's at stake in its answer
changing what people rely on now, so exposure counts how unsettled what
people rely on is, as well as how short it falls. How each is rated, and
why the same scale reads differently on a decision, is on
[risk](risk.md#decisions).

## Its bands

Its bands are the [verdicts](risk.md#verdict), by the third its rounded
score falls in, and readers draw it as they draw a risk: bars rising to its
verdict, and its score, in its verdict's color, named as exposure so it isn't
taken for one gap's risk:

| Band           | From | What it means                                                |
| -------------- | ---- | ------------------------------------------------------------ |
| `acceptable`   | 0    | Little is at stake in what's open on it: fine to leave open. |
| `tolerable`    | 33   | What's open on it is OK to leave for now, but worth closing. |
| `unacceptable` | 67   | What's open on it isn't OK to leave open.                    |

Its band comes from its score alone, so the two always agree. A
capability's exposure is never in a better verdict than its worst gap, but
across several capabilities it's an average, so one with an
[unacceptable](risk.md#verdict) gap among many with none is a small share,
and the whole can be `acceptable`. Readers still point that gap out: it's
what drags the exposure most, and it shows among the verdicts of what's open
there. Why it's an average is
[a tradeoff](../tradeoffs/exposure-averages-the-whole.md).

## Reading it

- **It isn't stability.** A capability's level is declared, and says how
  much people can depend on it. Exposure says what the gaps still open on it
  could cost, whatever its level, and never changes the level: a GA
  capability with unacceptable exposure is still GA.
- **It's on risk's scale.** 100 is a certain damaging gap reaching everyone.
- **The riskiest leads, and the rest fill in.** A gap in something every
  capability relies on, such as a product mechanism, counts on each of
  them, but each capability still counts once in the average.
- **Promoting never raises a capability's own.** A gap's risk is the same
  at every level. Across several, promoting one weighs it more, so what's
  open on it counts for more.
- **Answering a decision can lower it, or not.** Answering removes the
  decision's risk, but what its answer becomes, such as a new gap, counts
  on its own.

## Example

In Hotel Bookings, Reservations' Book a room, at Beta, has its calendar
needing a mouse, at 70, `unacceptable`, putting 49% at stake; deployment's
migrations going only forward, at 50, 25%; and clashes logged as unknown, at
20, 4%. Its band's top is all of it, so each takes its share of what's left:
1 − 51% × 75% × 96% ≈ 63% at stake, an exposure of 80. Cancel a booking, at
Alpha, has late cancellations refunded in full, at 100, counting as 99.5, and
the migrations: 1 − 1% × 75% ≈ 99%, or 100. Book rooms for a group, at
Prototype, has the migrations and the clashes, both within `tolerable`,
whose top is 44%: 44% × (1 − 43% × 91%) ≈ 27%, or 52. Weighed by what each
level declares:

```text
(60 × 63% + 35 × 99% + 15 × 27%) ÷ (60 + 35 + 15) ≈ 70% at stake, an exposure of 84
```

That's `unacceptable`, with Cancel a booking's refunds the riskiest among it.

## How it's written

Nothing is written for it in a doc, and it isn't in
[state](state.md): readers work it out once projects
are put together, since a mechanism that applies across a product shows on
every project's capabilities.
