---
docqet: concept
id: risk
name: Risk
description: >-
  How much one [gap](gap.md) or rated [open decision](open-decision.md) could
  cost the people it reaches: a score from 0 to 100, with a verdict on
  whether it's OK to leave open.
confused-with:
  - concept: "concept:exposure"
    summary: >-
      what the gaps and decisions on some capabilities put at stake together, as a percentage. Risk is one gap's or decision's.
  - concept: "concept:stability-level"
    summary: >-
      how much you can depend on a capability, as declared. Risk says what a gap could do, the same on every capability it's on, and never changes a level.
  - concept: "concept:readiness"
    summary: >-
      how ready people can rely on the software being. It's maturity less what's at stake.
  - term: "A priority"
    summary: >-
      Docqet doesn't say when a gap is closed. Risk says what's at stake; deciding what to do first is up to the people doing it.
---

Nobody writes it down. Across some capabilities, what their gaps and
rated decisions put at stake is their [exposure](exposure.md).

A long list of gaps says nothing about which ones to care about. Docqet can't
know how a running system is used, but it can tell what's at stake from the
judgement written down beside it, so readers score each gap's risk and the
ones that matter are read first. It comes from three ratings, written by
hand on every gap, since only people know them:

- **Impact**: how bad it is for those it reaches when it bites.
- **Likelihood**: how likely it is to bite within a year.
- **Reach**: how many of the people the software serves it would reach.

An open decision can be rated with the same three, read about what its
answer could change rather than about something biting, and then has a risk
worked out the same way: see [Decisions](#decisions).

Risk is what the gap itself could do, and nothing else. The level of what
it's on never changes it: how far along the work is, and the outcomes a gap
leaves [unmet](gap.md#affects), are what [maturity](maturity.md) counts, so
nothing is counted twice. A gap's risk is the same on every capability it
shows on, and stays the same when one is promoted.

## How it's worked out

As [risk is its ratings](../rules/risk-is-its-ratings.md) says:

```text
risk = impact × likelihood × reach × 100, rounded
```

| Impact         | Factor |     | Likelihood | Factor |     | Reach  | Factor |
| -------------- | ------ | --- | ---------- | ------ | --- | ------ | ------ |
| `damaging`     | 1      |     | `certain`  | 1      |     | `all`  | 1      |
| `blocking`     | 0.7    |     | `expected` | ¾      |     | `most` | ¾      |
| `inconvenient` | 0.4    |     | `possible` | ½      |     | `some` | ½      |
| `negligible`   | 0.1    |     | `unlikely` | ¼      |     | `few`  | ¼      |

- **Every gap rates all three.** None has a default, so every gap has a
  risk. A certain gap reaching everyone scores as its impact alone.
- **A gap counts only where something's started.** It shows on drafts as
  anywhere, but a draft counts toward no exposure, since
  [it claims nothing](../rules/drafts-claim-nothing.md).

Where there's more than one gap, as in a capability, feature, area,
persona, initiative or component, they're shown as their highest risk and
how many fall in each verdict.

## Verdict

A risk's **verdict** says whether it's OK to leave the gap open, by the
third its score falls in. A gap that's `unacceptable` isn't OK to leave
open, and lowers [readiness](readiness.md) a lot:

| Verdict        | Score     | What it means                           |
| -------------- | --------- | --------------------------------------- |
| `acceptable`   | 0 to 32   | Fine to leave open.                     |
| `tolerable`    | 33 to 66  | OK to leave for now, but worth closing. |
| `unacceptable` | 67 to 100 | Not OK to leave open.                   |

Every score for a gap reaching everyone:

| Impact         | `certain` | `expected` | `possible` | `unlikely` |
| -------------- | --------- | ---------- | ---------- | ---------- |
| `damaging`     | 100       | 75         | 50         | 25         |
| `blocking`     | 70        | 53         | 35         | 18         |
| `inconvenient` | 40        | 30         | 20         | 10         |
| `negligible`   | 10        | 8          | 5          | 3          |

Reaching `most`, `some` or `few` takes it to ¾, ½ or ¼ of that. So only a
damaging or blocking gap that's at least expected, reaching nearly
everyone, is `unacceptable`.

## What's at stake

What a risk puts at stake is its score squared, as a share, as
[at stake is risk squared](../rules/at-stake-is-risk-squared.md) says: 20
puts 4% at stake, 50 puts 25%, 70 puts 49%, and 100 counts as 99.5, so it
puts 99%: no single risk takes everything. So a few serious gaps weigh far
more than many small ones, and that share is what
[readiness](readiness.md) takes off what each capability earns.

## Exposure

What the gaps still open on some capabilities put at stake, as in a
feature, an area, a project, an initiative or what a persona uses, is
their [exposure](exposure.md): on the same scale as risk, led by the
riskiest gap or rated decision on each, with the same verdicts as its
bands.

## Rating a gap

Risk is worked out from each gap's `impact`, `likelihood` and `reach`. How to
rate each, with the tests and where the lines fall, is on
[gap](gap.md#whats-at-stake). Rate what the gap could do, never higher
because of the level of what it's on, or for a condition nobody has
declared. Risk orders what's written, and never decides whether something is
[worth writing down](gap.md#whats-worth-writing-down).

## Decisions

An [open decision](open-decision.md) rated with
`impact`, `likelihood` and `reach` has a risk, worked out exactly as a
gap's is, with the same factors and verdicts, so the two are ordered
together, riskiest first. One with no ratings has none.

The numbers are the same, but what they're about isn't. A gap's risk is
what's at stake while something falls short. A decision's is what's at
stake in its answer changing what people rely on now:

| Rating         | On a gap                                       | On a decision                                                        |
| -------------- | ---------------------------------------------- | -------------------------------------------------------------------- |
| **Impact**     | How bad it is for those it reaches, if it bit. | How bad it is for those it reaches, if the answer changes it.        |
| **Likelihood** | How likely it is to bite within a year.        | How likely it is that the answer changes what the software does now. |
| **Reach**      | How many of the people served it would reach.  | How many of the people served the change would reach.                |

A decision counts on every capability the docs it's on cover, as
[where it counts](open-decision.md#where-it-counts) lays out. Whether it's
rated or not, an outcome it affects is unmet until it's answered, which
costs [maturity](maturity.md), not risk. A gap, a tradeoff and a decision
are never about the same thing, so nothing is counted twice: see
[one thing, one doc](doc.md#one-thing-one-doc). How to rate a decision is
on [open decision](open-decision.md#whats-at-stake).

## Tradeoffs

A [tradeoff](tradeoff.md) has no risk. Risk asks
whether it's OK to leave a gap open, and a tradeoff is someone's answer: they
weighed its drawback and chose to live with it.

## Examples

Hotel Bookings'
[deployment](../../examples/hotel-bookings/docqet/mechanisms/deployment.md)
has migrations with no down step, so undoing a release that changed the
schema means restoring last night's database. Its gap,
`migrations-only-go-forward`, is `damaging`, `possible`, since a release like
that seldom needs undoing, and it reaches everyone:
1 × ½ × 1 = 50, `tolerable`, putting a quarter at stake. It's 50 on each of
the eight capabilities that rely on deployment, from check-out at GA to the
rate calendar at Prototype. It affects `outcome:reliability/ga/recovery`,
which only GA expects, so check-out earns none of that outcome's share of
its maturity.

The [ledger](../../examples/hotel-billing/docqet/components/ledger.md)'s
`corrections-of-corrections-untested` is `damaging` too, but only a
twice-corrected charge is at stake, so it reaches `few`, and it's `expected`,
since someone is likely to change how corrections work:
1 × ¾ × ¼ ≈ 19, `acceptable`.

Children's city tax corrected by hand is `inconvenient` and happening now,
so `certain`, and reaches every clerk: 0.4 × 1 × 1 = 40, `tolerable`. It's
riskier than the ledger's gap, which could do more harm but to far fewer.

Together, the gaps on Reservations' capabilities give it an exposure of
84, `unacceptable`: [exposure](exposure.md#example) shows how.

## How it's written

Each gap's `impact`, `likelihood` and `reach` are written in its doc, on the
[gap](gap.md), and a rated decision's on the
[decision](open-decision.md). Nothing else is
written for risk, and
it isn't in [state](state.md): readers work it out
once projects are put together, since a mechanism that applies across a
product shows on every project's capabilities.
