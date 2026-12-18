---
docqet: concept
id: gap
name: Gap
description: >-
  A known shortfall in what the software does, or in how it's built, that
  needs work nobody has done yet: building, deciding, designing or testing. We
  intend to close it.
confused-with:
  - concept: "concept:tradeoff"
    summary: >-
      something we've decided to live with, and don't intend to close.
  - concept: "concept:open-decision"
    summary: >-
      what's intended isn't settled yet.
  - term: "A draft [capability](capability.md)"
    summary: >-
      a whole result of value not started yet.
  - term: "A bug"
    summary: >-
      the software meant to do something and doesn't, closed by fixing the code, in the issue tracker. A gap needs work nobody has done yet.
  - term: "A task"
    summary: >-
      Docqet doesn't say when or how a gap is closed. Planning that is a task tracker's job. [Risk](risk.md) says what's at stake, not what to do first.
---

It's something the software should do, and doesn't yet: a capability
says so, a rule it follows does, or the level it's at expects
it. It's written down as it's found, usually while building, rather than
hidden, so people see it before they depend on what it's in. Not every
shortfall is one: software always falls short somewhere, and only what's
[worth writing down](#whats-worth-writing-down) is written. When and how we
close it is up to us: Docqet lists it so we know about it. Whether
something is a gap, a tradeoff or an open decision, and never two of them,
is [one thing, one doc](doc.md#one-thing-one-doc).

A gap is a doc of its own, with its own file, ID and body. It names the
docs it's on, and they never list it.

## What it's on

A gap is on what someone would notice it in. Its `kind` says who that is, and
`on` names one doc or more of the types its kind allows:

| Doc | Gap | Why, and where it goes instead |
| --- | --- | --- |
| [Capability](capability.md) | Product | What someone using it would notice, such as the room calendar needing a mouse. |
| [Mechanism](mechanism.md), [component](component.md) | Technical | What only someone working on the code would notice. It shows on every capability the mechanism applies to or the component serves. |
| [Feature](feature.md) | None | A capability it lacks is a draft capability, so it can be seen, given a level and planned. A shortfall across several of its capabilities is one gap on all of them. |
| [Area](area.md) | None | A limit across a whole area is a [rule](rule.md) if it's a must, or a [tradeoff](tradeoff.md) on the area if it's a choice. A shortfall in several capabilities is one gap on all of them. |
| [Initiative](initiative.md) | None | It's deleted once its work is done. The gap goes on its capabilities, and shows on the initiative through them. |
| [Persona](persona.md), [problem](problem.md) | None | The problem space never names the software, and a gap is in the software. A problem's page shows the gaps on the capabilities solving it, and a persona's the product ones on the capabilities they use. |
| [Rule](rule.md) | None | A rule is decided once its doc exists. A gap on whatever doesn't hold to it yet [affects](#affects) it. |
| [Entry](entry.md) | None | One of the things a concept names, not something built. It's a gap on the capability that uses it, or a draft capability when none does. |
| [Concept](concept.md) | None | A definition, not something built. A meaning that isn't settled is an [open decision](open-decision.md) on what uses the word. |
| [Archetype](archetype.md) | None | A kind of component, not code. A shortfall in every component of a kind is a gap on a mechanism, or one gap on all those components. |

## Product or technical

Every gap says which it is in `kind`:

- **A product gap**, such as the room calendar not being usable from the
  keyboard, is on capabilities, and written in the business's words, for the
  people the product serves: what they can't do or get yet, never how the
  software is built.
- **A technical gap**, such as nothing testing a correction of a correction
  in the ledger, is on mechanisms or components, and written in the code's
  words, for engineers. It shows on every capability that relies on what it's
  on. Technical debt is a technical gap.

The kind is written, not worked out from `on`, so the author says who it's
for up front, a check can say that a product gap is on a component rather
than only that its docs disagree, and the kind is still known when `on`
names another project's doc that isn't indexed. A doc in `on` that its kind
doesn't allow, or an `on` that mixes kinds, is `invalid-frontmatter`.

**What people see is product, however it's shown.** A shortfall anyone
using the software would notice is a product gap on the capability, even
when it's in how something is shown rather than what's there: what people
need is a step further than it should be, the same thing is said in two
places, or one view has to be chosen again in another. It's written by its
effect, such as "clerks hunt for today's arrivals every morning", never by
the screen, page or control it's on. How the screen is laid out, and why,
is the component's.

**One thing is one doc, on the side where it's decided.** A shortfall with
a visible effect and a technical cause is never two docs, which would count
its risk twice on the same capabilities and leave two docs to close:

- **People should get something and don't**: one product gap, written by
  its effect, with an [annotation](annotation.md) on the code that causes
  it. The annotation is its link to the code.
- **A choice about how it's built costs people something**: one technical
  [tradeoff](tradeoff.md), or a technical gap if it's meant to change, whose
  description says in people's words what they see. It shows on every
  capability its component or mechanism serves.
- **Only someone working on the code would notice**: one technical gap.

## What isn't a gap

A gap is what falls short in the thing itself, never what a level already
says:

- **A missing capability** is a draft capability, not a gap.
- **Relying on another capability in the product** isn't one: that
  capability's own level and maturity already say how far along it is.
  Relying on something outside the product that's less stable, such as a
  third party's preview API, is a gap from Alpha, on the capability, that
  affects `outcome:security/alpha/stable-dependencies`.
- **Being behind a flag, opt-in, not yet in production, or still changing**
  is what Prototype and Alpha mean, so none of it is a gap there.
- **A bug usually isn't one.** When the software is meant to do something and
  simply doesn't, fixing the code closes it, so it belongs in the issue
  tracker. A known bug is a gap only when it won't be fixed soon and changes
  what people can rely on.

What a level already says becomes a gap only where the level says otherwise,
such as a Beta capability that still isn't available to the people it
serves.

## What's worth writing down

Docqet lists what someone relying on the software, changing it or deciding
about it should know of, so they see it in time. It isn't a log of every
defect: a short list of real gaps is worth more than a complete one. A gap
is written only when all four hold:

1. **Someone would assume otherwise**: a person relying on what it's on,
   changing its code, or deciding about it would reasonably expect it to
   work.
2. **Closing it takes work nobody has done**, as above.
3. **It bites as things stand**: for the people and uses its
   [personas](persona.md), [problems](problem.md) and
   [rules](rule.md) describe, never for ones the software might
   have one day, such as many more people, a public audience, or a duty
   nobody has declared. When that day comes, it's a gap then.
4. **It's in the work being done**: an agent writes the gaps it leaves in
   what it built or changed, and reports what it noticed elsewhere for a
   person to decide on.

So a preference for how the code could be better, a hypothetical, or an
outcome only a higher level expects, which promoting shows as unmet, is
never a gap. Nor is a second gap for a limit one already says: that one is
widened. Work that closes part of a gap narrows it, and what's left is the
same gap, never new ones.

[Risk](risk.md) orders what's written, and never decides whether to write
it. A gap whose risk is `acceptable` is still written when someone would
assume otherwise: the calendar needing a mouse is worth knowing however few
it reaches.

## What's at stake

A gap says what's at stake with its `impact`, `likelihood` and `reach`.
Every gap rates all three: none of them has a default, and a gap missing
one is `invalid-frontmatter`. All three are about what the gap itself could
do, never lowered or raised by the levels of what it's on: how far along
those are is [maturity's](maturity.md) to say. So they aren't rated again
when a capability is promoted. Readers order gaps by the
[risk](risk.md) worked out from them.

All three ratings are judgement, in that software's circumstances, and none
of them needs to be exact. Where in
the code a gap is doesn't change them, so a gap in a background job, a
library or a deploy script is rated the same way as one on a screen.

**Rated only on what's declared.** The circumstances are the ones the docs
show, through the personas, problems and rules and what the gap is
on, or that a person has said. That holds for every gap alike, whether it's
about security, the law, load or anything else: misuse is likely only if
someone who would misuse it can reach it, legal exposure counts only where a
rule or a person says the duty applies, and load only at the use the
docs describe. A condition nobody has declared is a question to ask, never a
reason to rate higher. When a rating rests on an assumption, the description
says what it is, so a person can correct the assumption, not just the
rating.

### Impact

How bad it is for those it reaches, if it bit. It's one of four, from least
to most, each taking more than the one before:

| Impact         | What's lost                   | The test                                                                                                                                                                                                              |
| -------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `negligible`   | Nothing                       | Nothing anyone relies on changes. At most, someone notices it.                                                                                                                                                        |
| `inconvenient` | Time                          | What people rely on still comes out right, but it takes them extra time, a step by hand, or a workaround.                                                                                                            |
| `blocking`     | The outcome                   | Someone, or some group of people, can't get done what they rely on it for, by any route available, until it's closed. They know it, and it waits.                                                                     |
| `damaging`     | Something they can't get back | It leaves something wrong that can't be fully put right, or that someone acts on without knowing, at a cost: data lost or kept wrong, money moved wrongly, legal or financial exposure, someone able to do what they shouldn't. |

Ask these in order, and stop at the first yes:

1. Could it leave something wrong that can't be fully put right, or that
   someone acts on without knowing, at a cost? It's `damaging`.
2. Could it stop someone getting done what they rely on it for, with no way
   around it? It's `blocking`.
3. Does it cost someone time, a step by hand, or a workaround, while what
   they get is still right? It's `inconvenient`.
4. Otherwise, it's `negligible`.

Where the lines fall:

- **A wrong result someone notices and puts right is `inconvenient`**: clerks
  correcting children's city tax by hand. It's `damaging` only once nobody
  catches it, or it can't be taken back.
- **Only people count.** A gap that changes nothing for anyone yet, such as
  records that are never cleaned up, is `negligible`, however untidy it is.
- **It's never lowered for being rare or reaching few.** That's what
  likelihood and reach are for. A calendar that needs a mouse is `blocking`
  for anyone who can't use one, however few they are.
- **When torn between two, pick the lower** unless the higher one's test is
  plainly met. That keeps `damaging` rare, so it means something.
- **A gap that only bites in certain conditions**, such as untested code, is
  rated by what would happen if it bit, and its description says what the
  conditions are.

### Likelihood

How likely it is to bite within the next year:

| Likelihood | The test                                             |
| ---------- | ---------------------------------------------------- |
| `certain`  | It's happening, or it definitely will within a year. |
| `expected` | You'd bet on it happening within a year.             |
| `possible` | It could happen, but you wouldn't bet on it.         |
| `unlikely` | It would surprise you.                               |

A gap that's biting today is `certain`. One that bites only in some
condition, such as untested corrections that matter only when someone changes
them, is rated by how likely that condition is, and its description says what
the condition is. When torn between two, pick the lower, and say in its
description why it could be higher.

### Reach

How many of the people the software serves it would reach, if it bit: the
people its capabilities' [personas](persona.md)
stand for, and whoever runs it, builds on it, or depends on what it
produces:

| Reach  | The test                                           |
| ------ | -------------------------------------------------- |
| `all`  | Everyone the software serves.                      |
| `most` | Most of them: it's the usual case.                 |
| `some` | A real share of them, but not the usual case.      |
| `few`  | A small group with a particular need or situation. |

It's who they are and what they do, not a count anyone has to know. So the
same gap can reach differently in different software: a calendar that needs a
mouse reaches `some` of a public booking site's guests, and `few` of an
office tool's staff. When it's unclear, or when torn between two, pick the
lower, and say in its description why it could be higher.

Reach is who it would really reach, worked out the same way whatever the
gap is about. Someone able to see another tenant's data reaches `all` when
every tenant's data is open to it, not because of what kind of gap it is.

## Affects

The docs promise things by being written: a
[level](stability-level.md) expects every outcome the
[stability rubric](rubric.md) lists at it, and following a rule says the
rule holds. A gap, a tradeoff and an
[open decision](open-decision.md) are the three ways of saying "except
here", and `affects` is how each says which promise it's about, as `on`
says where. What it
means comes from what's doing the affecting:

| `affects` → | An outcome | A rule |
| --- | --- | --- |
| **Gap** | Not met yet | Not held yet |
| **Tradeoff** | Not met, by choice | |
| **Decision** | Open: unmet until it's answered | |

What each means for a tradeoff and a decision is on
[Tradeoff](tradeoff.md) and [Open decision](open-decision.md). For all
three:

- **It's a list of references**: `outcome:<quality>/<level>/<id>` or
  `rule:<id>`, of the types the table allows. Any other
  target, such as a capability, a persona, or another gap, tradeoff or
  decision, is `invalid-frontmatter`: the docs it's on are already what it's
  about, which gap to close first is for a task tracker, and one thing is
  never two docs, as [one thing, one doc](doc.md#one-thing-one-doc) says. A
  reference to something that doesn't exist is `unknown-id`, or
  `unknown-outcome` for an outcome.
- **A gap affects rules of its own kind.** A capability that doesn't hold to
  a product rule yet has a product gap that affects it, whatever the cause,
  and a mechanism or component that doesn't hold to a technical rule yet has
  a technical one. One that affects a rule of the other kind is
  `invalid-frontmatter`.
- **The link is held by what's deleted first.** Closing a gap, reversing a
  tradeoff or answering a decision deletes its file with its `affects`, and
  what it affected goes back to how it was: an outcome to met, a rule to
  held.

For a gap:

- **Most gaps affect nothing.** They're limits on what they're on.
- **An outcome a gap affects is unmet** on each capability it shows on
  whose level expects it, and the capability earns none of that outcome's
  share of [maturity](maturity.md#what-a-capability-earns). A rule it
  affects shows as not held in its standing, and one the capability follows,
  from Alpha, leaves "Holds to its rules" unmet, an outcome
  worked out from what a capability follows, which nothing names. So does one
  its [area](area.md#rules-every-feature-keeps-to) follows, whether or not the
  capability lists it. What it
  affects never changes its [risk](risk.md).
- **A rule written before it's built** is followed with a gap affecting it,
  on whatever doesn't hold to it yet, since following a rule
  otherwise says it holds. City tax is added for children, so city tax
  doesn't yet hold to "children pay no city tax".
- **A gap about something that must always hold**, where no rule says so,
  means writing the rule and naming it: the rule is what we intend, and the
  gap is the part not done yet. Several gaps can affect one rule, each a part
  of it.

## Lifecycle

A gap has no state: it's open while its file exists. A closed gap's file is
deleted, with the `docqet:gap` annotations that name it, and git has its
history. A gap we decide never to close is deleted too, and written as a
[tradeoff](tradeoff.md), with its drawback. One that turns out to be
unsettled, since nobody knows whether the software should do it, is deleted
and written as an [open decision](open-decision.md), never kept beside one.

## How it's written

A gap is a doc whose `docqet` is `gap`, recommended in `docqet/gaps/`. Its
frontmatter, in order, is:

- **`docqet`** and **`id`**: its ID, so its reference is `gap:<id>`, such as
  `gap:calendar-needs-a-mouse`. The ID is the project's own: another project
  of the product can have a gap with the same ID, and it's another gap, as
  [product](product.md#technical-docs-are-each-projects-own) says.
- **`name`**: what falls short, in a few words, such as
  `Calendar needs a mouse`.
- **`kind`**: `product` or `technical`, as above.
- **`on`**: the docs it's on, one or more, all of types its kind allows.
- **Optionally, `affects`**: the outcomes and rules it affects.
- **`impact`**, **`likelihood`** and **`reach`**: what's at stake, as above.
- **`description`**: a sentence or two, of at most 200 characters.

Its body, if it has one, is anything more, such as the conditions it bites
in or what closing it would take.

The docs it's on don't list it, as no general doc lists what names it: the
[indexer](indexer.md) works out each doc's gaps. So the link is held by what's
deleted first, and closing a gap deletes one file, with nothing left behind
on the docs it was on.

Book a room's calendar falls short of an outcome Beta expects. It's
`certain`, since it's true today, and reaches `all`, since every clerk picks
dates with it.
[`calendar-needs-a-mouse.md`](../../examples/hotel-bookings/docqet/gaps/calendar-needs-a-mouse.md):

```markdown
---
docqet: gap
id: calendar-needs-a-mouse
name: Calendar needs a mouse
kind: product
on: [capability:room-booking]
affects: [outcome:usability/beta/everyone]
impact: blocking
likelihood: certain
reach: all
description: >-
  The room calendar can't be used from the keyboard, so clerks need a mouse to
  pick dates.
---
```

On [city tax](../../examples/hotel-billing/docqet/capabilities/city-tax.md),
a gap affects a rule. It's happening now, and every clerk corrects it:

```yaml
docqet: gap
id: children-corrected-by-hand
name: City tax charged for children
kind: product
on: [capability:city-tax]
affects: [rule:children-pay-no-city-tax]
impact: inconvenient
likelihood: certain
reach: all
description: >-
  Guests' ages aren't recorded, so city tax is added for every guest on a
  stay, and clerks correct it by hand for children.
```

A technical gap on the
[ledger](../../examples/hotel-billing/docqet/components/ledger.md)
affects an outcome. It's `expected`, since someone is likely to change how
corrections work within a year, and reaches `few`, since only a
twice-corrected charge is at stake:

```yaml
docqet: gap
id: corrections-of-corrections-untested
name: Corrections of corrections untested
kind: technical
on: [component:ledger]
affects: [outcome:maintainability/ga/others-can-change]
impact: damaging
likelihood: expected
reach: few
description: >-
  Nothing tests correcting a line that is itself a correction, so a change to
  how corrections work in `correct` could stop a twice-corrected charge
  netting to zero without anything failing.
```

The code it shows in points at it with an [annotation](annotation.md), in
place of a bare TODO:

```ts
// docqet:gap gap:corrections-of-corrections-untested
export function correct(bill: Bill, line: Line, id: string, businessDay: string): void {
```
