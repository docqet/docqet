---
docqet: concept
id: exposure
name: Exposure
description: >-
  How much the known problems on a feature, an area, a project, an
  initiative, or what serves a persona could cost the people relying on it:
  risk for the whole thing, scored and banded as risk is.
confused-with:
  - concept: "concept:risk"
    summary: >-
      what's at stake in one gap or decision, from 0 to 100, with a verdict. Exposure is about the whole, on the same scale and with the same verdicts, led by the riskiest gap or decision on each capability.
  - term: "[Spread](risk.md#spread)"
    summary: >-
      how one gap's or decision's risk spreads across the capabilities it shows on. It orders them; it isn't a total.
  - concept: "concept:maturity"
    summary: >-
      how far along the same capabilities are.
  - concept: "concept:readiness"
    summary: >-
      maturity less the exposure, with its steps.
  - concept: "concept:stability-level"
    summary: >-
      how much you can depend on one capability, as declared. Exposure never changes it.
---

It's how much the known problems here could cost the people relying on it:
aggregated [risk](risk.md), the gaps and rated decisions still open on some
capabilities, and the less stable capabilities they depend on, scored
together. It's like risk in every other way: a score from 0 to 100 on the same scale, never a percentage,
banded by the same verdicts and shown the same way, with its bars and its
score. Nobody writes it down. It's to [risk](risk.md) what
[maturity](maturity.md) is to stability: one capability's level, or one
gap's or decision's risk, is about a part, and maturity and exposure are
about the whole. It isn't their stability, which is declared.
[Readiness](readiness.md) takes what it puts at stake off their maturity,
turned back from the log scale first, so an acceptable exposure takes off at
most 9%.

## How it's worked out

A capability's exposure is led by the riskiest gap, rated decision or
[unstable dependency](risk.md#unstable-dependencies) on it: its own gap, one
on its feature or area, on what it's built on, or, for a decision, on a
persona it serves, a problem it solves or a constraint that bears on it, or
a capability it depends on at a lower level. Each is scored on that capability, as [risk](risk.md) says, so
its level and any claim it breaks are already in it. The riskiest's score is
where it starts, and its verdict is the capability's band. The others fill
the rest of that band toward its top, by their scores combined, each taking
its share of what the rest leave, and never past it. The exposure of several
is the average of each started capability's, weighted by its level weight,
as in [maturity](maturity.md), so exposure on GA counts for more than on a
Prototype:

```text
the others              = 1 − Π (1 − each other one's score on it ÷ 100)
a capability's exposure = riskiest + (top of its verdict − riskiest) × the others
exposure                = Σ (level weight × each capability's exposure) ÷ Σ level weight
```

The top of `acceptable` is 32, of `tolerable` 66 and of `unacceptable` 100,
each up to just short of the next verdict, and scores are taken unrounded. A
capability with no gaps, no rated decisions and nothing less stable that it
depends on has none. A decision with no
ratings never counts. Drafts don't count.

- **It's never in a worse verdict than the riskiest.** Every gap acceptable
  is an acceptable exposure, however many there are, since a verdict says
  whether it's OK to leave what's open.
- **One alone is its own score.** A capability with one gap open is exposed
  to that gap's risk.
- **A gap scored 0 adds nothing.** Its risk is the least there is, so it puts
  nothing at stake.
- **The others still count, within the band.** Closing one that scores above
  0 lowers it, unless the riskiest is already at the top of its band: three
  at 24 are 28, and two at 48 are 57. Closing the riskiest can lower it a
  lot, down to the next riskiest's band.

Which capabilities count:

- **A feature's** comes from its capabilities, each counted once, at its
  level.
- **An area's** comes from the capabilities in its features, each at its
  level too.
- **A project's**, or a product's, comes from every capability showing.
- **What serves a persona** comes from the capabilities that serve them.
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
[risk](risk.md#decisions). An unstable dependency is scored the same way
too, from fixed ratings, as [risk](risk.md#unstable-dependencies) says.

## Its bands

Its bands are the [verdicts](risk.md#verdict), by the third its rounded
score falls in, and readers draw it as they draw a risk: bars rising to its
verdict, and its score, in its verdict's color, named as exposure so it isn't
taken for one gap's risk:

| Band           | From | What it means                                                   |
| -------------- | ---- | --------------------------------------------------------------- |
| `acceptable`   | 0    | Little is at stake in what's open on it: fine to leave open.    |
| `tolerable`    | 33   | What's open on it is OK to leave for now, but worth closing.    |
| `unacceptable` | 67   | What's open on it isn't OK to leave open at the levels it's at. |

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
  much people can depend on it. Exposure takes the level as given, through
  each gap's risk, and says what the gaps still open against it put at
  stake. It never changes the level: a GA capability with unacceptable
  exposure is still GA, with gaps against what it claims.
- **It's on risk's scale.** 100 is a certain damaging gap reaching everyone
  that breaks a claim on GA. No gap on a Prototype, where little rides on
  it, scores more than 48, so a Prototype's exposure never goes past
  `tolerable`.
- **The riskiest leads, and the rest fill in.** A gap in something every
  capability relies on, such as a product mechanism, counts on each of
  them, but each capability still counts once in the average.
- **Promoting can raise it.** A gap's risk grows with the level it's on, and
  more where it breaks a claim the new level makes. Promoting a capability
  past what it depends on adds an unstable dependency.
- **Promoting can lower it elsewhere.** Promoting a capability others depend
  on lowers their unstable dependencies on it, or ends them once it reaches
  their level, so that step counts for each of them.
- **Answering a decision can lower it, or not.** Answering removes the
  decision's risk, but what its answer becomes, such as a new gap, counts
  on its own.

## Example

In Hotel Bookings, Reservations' Book a room, at Beta, has its calendar
needing a mouse, which breaks Beta's claim, at 70, `unacceptable`, and
deployment's migrations going only forward, at 48. The migrations fill 48%
of what's left of the band: 70 + 30 × 0.48 ≈ 84. Cancel a booking, at
Alpha, has late cancellations refunded in full, at 66, `tolerable`, the top
of its band, and the same migrations, at 38, so it stays 66. Book rooms for
a group, at Prototype, has only the migrations, at 24. Weighted as in
maturity:

```text
(84 × 4 + 66 × 3 + 24 × 2) ÷ (4 + 3 + 2) ≈ 65
```

That's `tolerable`, with Book a room's calendar unacceptable among it.

## How it's written

Nothing is written for it in a doc, and it isn't in
[state](state.md): readers work it out once projects
are put together, since a mechanism that applies across a product shows on
every project's capabilities.
