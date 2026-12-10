---
docqet: concept
id: tradeoff
name: Tradeoff
description: >-
  Something we chose over an alternative, with its benefit and its drawback,
  and decided to live with.
confused-with:
  - concept: "concept:gap"
    summary: >-
      something we intend to close.
  - concept: "concept:rule"
    summary: >-
      a promise the software keeps. If the software did otherwise than a rule, that would be a bug; if it did otherwise than a tradeoff, that would be better in some way we gave up for something we value more.
  - term: "A reason for how something is built"
    summary: >-
      why code or a screen is the way it is, with nothing given up for it. It's said in the body of the component or mechanism, not as a tradeoff.
---

A booking holds one room, not several, so a family that needs two rooms makes
two bookings. It's a decision, not something left to do. It says what we
chose, its benefit, and its drawback. We accept both together: they're what
came with the choice.

- **One tradeoff is one choice.** When a choice has two drawbacks, its
  drawback says both, rather than the choice being written twice.
- **Its benefit is what makes it a choice.** Without it, there's nothing to
  weigh the drawback against, so readers show a tradeoff with no `benefit` as
  missing it.
- **It's a doc of its own**, with its own file, ID and body. It names the
  docs the choice was made about, and they never list it.

## Tradeoff or not

Ask one question: **if the software did otherwise, would that be a bug, or
better in some way we gave up for something we value more?**

- **Better, and given up by choice: it's a tradeoff.** A booking holding
  two rooms would serve families better, and nothing would be wrong. The
  hotel gave that up to keep booking simple. What was given up is its
  `drawback`, and what was gained its `benefit`, whether that's building it
  sooner, costing less to run, staying simple, running faster or holding up
  better, so a technical tradeoff is one as much as a product one.
- **A bug: it's a [rule](rule.md)**, or a [constraint](constraint.md) when
  it comes from outside. Charging for a cancellation 72 hours ahead isn't
  better in any way: it cheats the guest.
- **Neither, since the other way would only be different: it isn't a
  tradeoff.** It's what the capability does, or, when it's about how it's
  built, a reason in the body of its [component](component.md) or
  [mechanism](mechanism.md), such as a page that opens what's clicked beside
  what's shown rather than in place of it, so the whole stays in view.

A limit we mean to lift isn't a tradeoff either: it's a [gap](gap.md). A
choice nobody has settled yet is an [open decision](open-decision.md).

Not every choice that passes is written down: only one someone would
otherwise "fix", or where a reader would reasonably ask why it isn't done the
obvious way. The rest is plain from the code, or a line in a component's
body.

## Said once

A choice is written once, as a tradeoff, and nothing else says it again. It
isn't also a rule: if the software did otherwise, that would be better in
some way, so it can't be a bug as well. It isn't also a gap or a decision:
those say the software should do the other way, or that nobody knows yet,
and a tradeoff says we chose not to, as
[one thing, one doc](doc.md#one-thing-one-doc) lays out. A component's or
mechanism's body can explain the code a technical tradeoff is about, and
names the tradeoff rather than saying it again.

## What it's on

A tradeoff is on the docs the choice was made about. Its `kind`, `product`
or `technical`, says which side of the software it's on, as a
[gap's](gap.md#product-or-technical) does, and `on` names one doc or more of
the types its kind allows:

| Doc | Tradeoff | Why, and where it goes instead |
| --- | --- | --- |
| [Capability](capability.md) | Product | Something it gives up on purpose, such as a booking holding one room, not several. |
| [Feature](feature.md) | Product | A capability we've decided not to build, such as taking no bookings from online travel agencies. |
| [Area](area.md) | Product | A choice about that part of the business as a whole. One that's a must, rather than a choice, is a [rule](rule.md). |
| [Mechanism](mechanism.md), [component](component.md) | Technical | Something how it's built gives up on purpose, such as working out a bill's balance every time it's asked for. |
| [Initiative](initiative.md) | None | It's deleted once its work is done. A choice made for a stretch of work is about the product, so it goes on its features or capabilities. |
| [Persona](persona.md), [problem](problem.md), [constraint](constraint.md) | None | The problem space isn't chosen: it's the world the software answers to. A technical limit isn't a constraint: it's a tradeoff on what it limits, or a gap. |
| [Rule](rule.md) | None | A rule is a promise the software keeps, so not holding it can't be a choice. Either the rule changes, or it's a gap. |
| [Concept](concept.md), [archetype](archetype.md) | None | Nothing is built in them to choose about. |

A doc in `on` that its kind doesn't allow, or an `on` that mixes kinds, is
`invalid-frontmatter`. One choice is one tradeoff, on one side, as one
shortfall is one [gap](gap.md#product-or-technical).

**A product tradeoff says what, never how.** Areas, features and
capabilities stay the same however they're built and whatever they look
like, so a tradeoff on them is too. It says what people get, or don't, in
the business's words: "a booking holds one room", not "the booking form has
one room field". A choice about how the software is built, or how a screen
is laid out, is a technical tradeoff on the component or mechanism, in the
code's words. When a choice about how it's built changes what people get,
it's still one tradeoff: the technical one, on what's built that way, whose
drawback says in people's words what they get, and it shows on every
capability that relies on it.

## No risk

A tradeoff isn't rated and carries no
[risk](risk.md). Risk asks whether it's OK to leave
something open, and a tradeoff is the answer: someone weighed its drawback
against its benefit and chose to live with it. Its drawback says what was
accepted, in words.

A drawback that only bites in certain conditions says what they are. A
choice that's fine until something changes, such as a quicker design that
slows down as bills grow, says so in its drawback, which is also when it's
worth looking at again.

A drawback that starts to worry someone means the choice isn't settled any
more, so it isn't a tradeoff: it's deleted, with its annotations, and
becomes an [open decision](open-decision.md) whose body says what the choice
is now, or a gap, if it's settled the software should do the other way.
Either is rated. It's never both a tradeoff and a decision, as
[one thing, one doc](doc.md#one-thing-one-doc) says.

## What it affects

A tradeoff answers the question code can't: is this deliberate? Code that
looks wrong on purpose points at its tradeoff, so neither a person nor an
agent "fixes" it.

When the choice means falling short of a [stability rubric](rubric.md)
outcome on purpose, the tradeoff [affects](gap.md#affects) it, and the
outcome shows as not met by choice rather than met, so it's neither taken
as met nor taken for a gap. It still counts as met in
[maturity](maturity.md#what-a-capability-earns): someone chose it.

A tradeoff can't affect a [rule](rule.md) or a [constraint](constraint.md).
Each is a promise the software keeps, so not holding one can't be a choice:
either the rule changes, or
it's a gap.

## Lifecycle

A tradeoff has no state: it's there while the choice stands. One we reverse
is deleted, with the `docqet:tradeoff` annotations that name it, and becomes
a gap, or a rule where the other way has become a bug. One someone questions
becomes an open decision.

## How it's written

A tradeoff is a doc whose `docqet` is `tradeoff`, recommended in
`docqet/tradeoffs/`. Its frontmatter, in order, is:

- **`docqet`** and **`id`**: its ID, its project's own, as a
  [gap's](gap.md#how-its-written) is, so its reference is `tradeoff:<id>`.
- **`name`**: what we chose, in a few words, such as
  `Front desk bookings only`.
- **`kind`**: `product` or `technical`.
- **`on`**: the docs the choice was made about, one or more.
- **Optionally, `affects`**: the rubric's outcomes it falls short of.
- **`description`**: what we chose, and what we didn't.
- **`benefit`**: what we hope to get by choosing it.
- **`drawback`**: what we give up or risk in return.

The description, benefit and drawback are each a sentence or two, and the
description is at most 200 characters, as every doc's is. Its body,
if it has one, is anything more, such as the alternatives weighed. On the
[ledger](../../examples/hotel-billing/docqet/components/ledger.md),
[`balance-worked-out-on-read.md`](../../examples/hotel-billing/docqet/tradeoffs/balance-worked-out-on-read.md):

```markdown
---
docqet: tradeoff
id: balance-worked-out-on-read
name: Balance summed on read, not stored
kind: technical
on: [component:ledger]
affects: [outcome:efficiency/beta/bounded]
description: >-
  A bill's balance is added up from its lines every time it's asked for, not
  stored on the bill.
benefit: >-
  The balance can never disagree with the lines, and there's nothing to keep
  in step when a line is added.
drawback: >-
  Opening a bill gets slower as lines are added to it, which shows once a bill
  grows to thousands of lines, as on a long company stay.
---
```

The code it explains points at it with an [annotation](annotation.md):

```ts
// docqet:tradeoff tradeoff:balance-worked-out-on-read
export function balance(bill: Bill): number {
```

A feature's tradeoff, a capability we've decided not to build, is written
the same way, on
[Reservations](../../examples/hotel-bookings/docqet/features/reservations.md):

```yaml
docqet: tradeoff
id: front-desk-bookings-only
name: Front desk bookings only
kind: product
on: [feature:reservations]
description: >-
  Bookings are taken at the front desk, not from online travel agencies.
benefit: >-
  No agency integrations to build or keep working, while most bookings come
  straight to the desk.
drawback: Clerks enter each agency booking by hand, as it arrives by email.
```
