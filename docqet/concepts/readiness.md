---
docqet: concept
id: readiness
name: Readiness
description: >-
  Whether people can rely on the software today: how far along it is, less
  what the known problems could cost them. It's our recommendation, from the
  engineering judgement written down beside it.
confused-with:
  - concept: "concept:maturity"
    summary: >-
      how far along the work is, for planning. Readiness is maturity less what's at stake.
  - concept: "concept:stability-level"
    summary: >-
      how much people can depend on one capability, declared.
  - concept: "concept:exposure"
    summary: >-
      what the open gaps and rated decisions put at stake. Readiness takes it off what each capability earns.
---

That judgement is each capability's [stability level](stability-level.md),
the expected outcomes its [gaps](gap.md) and
[open decisions](open-decision.md) leave unmet, and the [risk](risk.md) of
those that are rated. Nobody writes it down.

## What's missing from 100%

Readiness starts from 100% and takes off what's missing, as
[readiness is maturity less what's at stake](../rules/readiness-is-maturity-less-at-stake.md)
says. What's missing is three things, each averaged across the started
capabilities it counts, and they add up to it:

| Part           | What it is                                                                            | What gives it back                                         |
| -------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Short of GA    | 100 less what each capability's level declares: Prototype 85, Alpha 65, Beta 40, GA 0 | Promoting                                                  |
| Outcomes unmet | What each level declares, less what the capability earns                              | Closing gaps and answering decisions                       |
| At stake       | What each capability earns × its share at stake                                       | Closing gaps, answering rated decisions, rating them lower |

So one capability's readiness is what it earns, less its share at stake:

```text
readiness = earned × (1 − share at stake)
```

Several capabilities' is the average of theirs, worked out from the
capabilities themselves, never from their parts' figures, as
[a roll-up is worked out from its capabilities alone](../rules/roll-ups-come-from-capabilities.md)
says. 100% is every started capability at GA, every outcome met and nothing
open. [Maturity](maturity.md) is readiness before what's at stake: 100% less
short of GA and outcomes unmet.

## Risk counts for more on more stable work

What's at stake takes a share of what each capability earns, so the same
gap can take up to 100 points off a GA capability and up to 15 off a
Prototype. Each verdict takes off what it says: an `acceptable` exposure,
fine to leave open, takes at most 11% of what's earned, a `tolerable` one
from 11% to 44%, and an `unacceptable` one from 44% up to 99%. No single
risk takes everything:

| Exposure | 0  | 20 | 32  | 50  | 66  | 70  | 85  | 100 |
| -------- | -- | -- | --- | --- | --- | --- | --- | --- |
| At stake | 0% | 4% | 10% | 25% | 44% | 49% | 72% | 99% |

Exposure itself weighs each capability by what its level declares, as
[risk weighs more on more stable work](../rules/risk-weighs-more-on-stable-work.md)
says, while what's at stake in readiness comes off what each earns. So a
roll-up's readiness is its maturity × (1 − its exposure's share) only when
every outcome is met, and close to it otherwise. The three parts always add
up.

## Doing the work always raises it

As [promoting raises maturity and readiness](../rules/promoting-raises-readiness.md)
and [lowering risk raises readiness](../rules/lowering-risk-raises-readiness.md)
say, with nothing else changed:

- **Promoting** a started capability raises it, by less where what's open
  on it leaves the new level's outcomes unmet, or takes a share of what it
  earns.
- **Closing a gap, answering a decision or rating one lower** raises it,
  and lowers exposure where it's rated.

Each raises it by some amount, however small, before rounding: no outcome
takes all of what's earned, and no risk takes all of it, a risk of 100
included. A new gap lowers it, and so can starting a draft, since a new
Prototype counts from then on.

Gaps and open decisions lower it two ways, each counted once:

- **Through outcomes unmet**, by each expected outcome they leave unmet,
  rated or not, costing more the further along the capability is. A
  tradeoff never does: someone chose it.
- **Through what's at stake**, by what the rated ones could do, from their
  impact, likelihood and reach alone, the riskiest on each capability most.
  An acceptable gap or decision barely lowers it, a tolerable one a little,
  and an unacceptable one a lot.

A gap lowers it because something falls short; a decision because its
answer could change what people rely on.

## What it counts

| Readiness of                                        | Counts                                 |
| --------------------------------------------------- | -------------------------------------- |
| A capability                                        | Itself                                 |
| A feature                                           | Its capabilities                       |
| An area                                             | The capabilities in its features       |
| A project, a product, or several projects shown     | Every capability showing               |
| A problem                                           | Every capability that solves it: those the features solving it rely on |
| A persona                                           | Every capability they use              |
| A feature, for a persona                            | The capabilities in it they use        |
| An initiative                                       | Every capability that lists it         |

Showing one [initiative](initiative.md) narrows every
capability showing to its own, the way showing only some projects does, so
every readiness counts only those.

## Its quarters

Something with no started capabilities has no readiness. Otherwise it falls
in a quarter of its own, named for what it recommends, so it's never
mistaken for maturity.

| Readiness | From | What it recommends                                                                        |
| --------- | ---- | ----------------------------------------------------------------------------------------- |
| Unready   | 0%   | Most of what they need is still being explored, or what's open on it puts a lot at stake. |
| Partial   | 25%  | Some of it can be used, but much of what they need is still taking shape.                 |
| Viable    | 50%  | Enough is settled for them to rely on day to day.                                         |
| Ready     | 75%  | What they need is mostly stable, and little is at stake in what's still open.             |

The quarter comes from the percentage alone. An unacceptable gap or
decision lowers it a lot, through what's at stake, but doesn't cap it.

## Its steps

Readers show with it what would raise it, and by how much, most first:
its [steps](../capabilities/find-the-next-step.md). Each is one thing
that could be done:

- **Promoting** a started capability to its next level, which raises
  what it earns by the outcomes the new level expects, less what's open on
  it takes.
- **Promoting several**: every capability in a feature or an area, where
  that's more than one, each to its own next level, the same way.
- **Closing** a gap, which takes its risk out of the exposure of every
  capability it's on, and gives back the outcomes it left unmet.
- **Answering** a decision, the same way. One with no ratings is a step
  only where it leaves an outcome unmet.
- **Closing or answering several**: every gap, or every decision, that's a
  step in a feature or an area, where that's more than one, all at once.

One capability among many moves readiness little, so readers group
steps by kind, gaps, promotions and decisions, and roll them up by part,
one level below what they're of: a product's or project's areas; an
area's, persona's, problem's, constraint's or initiative's features; a feature's capabilities; and
a capability's own steps. A part's steps of one kind are one step, all of
them done at once, and a part with one of a kind shows that one. A gap or
decision on capabilities in more than one part stays a step of its own.

Three features of ten capabilities each, all at Prototype with no gaps, are
15% ready. Promoting any one capability adds about 0.7%:

```text
(29 × 15 + 35) ÷ 30 = 470 ÷ 30 ≈ 15.7%
```

So each feature shows one promotion, its ten to Alpha, which would make it
21.7%, ten times what one adds, since promotions of different capabilities
add up exactly:

```text
(20 × 15 + 10 × 35) ÷ 30 = 650 ÷ 30 ≈ 21.7%
```

What a rolled-up step adds is worked out with all of it done at once, since
gaps and decisions overlap: one can be on several capabilities, and several
on one. Opening one looks into its part: its steps one level down, each
still adding what it adds to what was being looked at, and so on down to
the single steps.

Every gap and decision on a started capability raises it by something,
however little. Only one that counts on drafts alone, or a decision with no
ratings that leaves no outcome unmet, raises nothing, so isn't a step. One
on several capabilities is one step, counting all of them.

Steps are one at a time, from where things stand. Everything between
something and 100%, each capability's promotions all the way to GA and
every gap and decision, with what each would give back, largest first, is
[the way to full readiness](../capabilities/see-the-way-to-ready.md). Its
first is what drags readiness down most.

100% isn't a finish line. Software that keeps growing has newer parts
settling in, and a step or the way to 100% says what could be done, not
what has to be: whether it's worth doing, and when to stop, is for people
to judge. Something with nothing left shows none, without saying it's done.
Drafts are listed as not started.

## Reading it

- **It's a recommendation, not a verdict.** A persona at 60% who can do
  without the one capability whose gaps put most at stake can start using
  the rest. That's for people to judge.
- **Doing the work never reads as worse.** Promoting, closing a gap or
  answering a decision always raises it, by a little or a lot.
- **New work lowers it by its share.** A new capability at Prototype
  counts from then on, 85 points short of GA, so starting one lowers
  readiness without anything having got worse: five GA capabilities with no
  gaps and a new Prototype are (5 × 100 + 15) ÷ 6 ≈ 86%.
- **It's as good as what's written down.** A gap nobody wrote, or rated too
  low, leaves a capability counting in full. We live with that.

## Example

In Hotel Bookings, the front desk clerk uses room booking and check-in at
Beta, cancellations at Alpha, check-out at GA, and group bookings at
Prototype. Room status serves them, since they see which rooms are ready
from it, but the housekeeper is who uses it, so it isn't counted. Their
levels declare (60 + 60 + 35 + 100 + 15) ÷ 5 = 54%, and they earn 52.9%:
the calendar needing a mouse and clashes logged as unknown leave two of
Beta's outcomes unmet on room booking, the clashes leave one on check-in,
late cancellations refunded in full leave cancellations not holding to its
rules, and deployment's migrations going only forward leave GA's recovery
unmet on check-out.

Each capability's share at stake is led by its riskiest gap, with the rest
taking their shares of what's left of its band. The migrations, damaging
but possible, 50, are on all five:

```text
                earned  at stake                                                         readiness
room booking     58.2%    63%   calendar needs a mouse, 70; migrations, 50; clashes, 20     21.4%
check-in         59.1%    27%   migrations, 50; clashes, 20                                 43.3%
cancellations    33.8%    99%   late cancellations refunded in full, 100; migrations, 50     0.3%
check-out        98.3%    25%   migrations, 50                                              73.8%
group bookings   15.0%    27%   migrations, 50; clashes, 20                                 11.0%

readiness   (21.4 + 43.3 + 0.3 + 73.8 + 11.0) ÷ 5 ≈ 30%
            = 100 − 46.0 short of GA − 1.1 outcomes unmet − 22.9 at stake
exposure    (60 × 63% + 60 × 27% + 35 × 99% + 100 × 25% + 15 × 27%) ÷ 270 ≈ 44% at stake, 66
```

That's Partial, with a tolerable exposure. Its steps one at a time, most
first, are:

```text
 +10.1%  close deployment's migrations-only-go-forward   exposure 66 → 50, on 5, recovery met
  +5.5%  check-in reaching GA                            maturity 53% → 60%
  +5.2%  close late-cancellations-refunded-in-full       exposure 66 → 58
  +4.4%  close calendar-needs-a-mouse                    exposure 66 → 60
  +2.9%  group bookings reaching Alpha                   maturity 53% → 57%
```

Closing deployment's gap counts on all five capabilities, and gives back
check-out's recovery. Promoting cancellations to Beta adds only 0.04%:
almost all of it is at stake while late cancellations are refunded in full.
Closed first, that gap would make the same promotion worth 3.8%. On the way
to 100%, short of GA is the largest part, and group bookings reaching GA,
12%, gives back the most of anything.

## How it's written

Nothing is written for it, and it isn't in
[state](state.md): readers work it out, since it
depends on [risk](risk.md) and maturity, which need projects put together: another
project's gaps can be on a capability, and its components can serve it.
