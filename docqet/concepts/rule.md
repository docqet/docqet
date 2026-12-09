---
docqet: concept
id: rule
name: Rule
description: >-
  A business rule: how the business runs, which the software must keep, and
  which the business decided and could decide differently.
confused-with:
  - concept: "concept:open-decision"
    summary: >-
      something not committed to yet. It becomes a rule once the business decides.
  - concept: "concept:concept"
    summary: >-
      what a word means. A rule says what must hold, in those words: "a child is a guest under 16" is a concept, and "children pay no city tax" a rule using it.
  - concept: "concept:constraint"
    summary: >-
      a rule that comes from outside, which the business couldn't change by deciding to, such as a law. Capabilities follow it as they do a rule.
  - concept: "concept:tradeoff"
    summary: >-
      a choice we made. If the software did otherwise than a rule, that would be a bug; if it did otherwise than a tradeoff, that would be better in some way we gave up for something we value more.
  - concept: "concept:capability"
    summary: >-
      a result someone gets, at a level. A rule is what must be true of that result in every capability that produces it, so a formula is a rule, never part of a capability.
---

What must or mustn't happen, how an amount is worked out, what follows when
something happens, and who may do what: each is a rule when the business
decided it and software that did otherwise would be wrong.

Each rule says what it is in the business's words, and why where that isn't
obvious. It says nothing about how the software looks or how the code
enforces it.

| A business rule | Its kind | Why the business holds to it |
| --- | --- | --- |
| A room can't be double-booked | Invariant | Two guests can't share a room they each paid for |
| Cancelling 48 hours ahead is free | Consequence | The hotel's terms let guests change their plans |
| A late cancellation costs the first night | Consequence | The room usually can't be rebooked at such short notice |
| Card numbers are never kept | Invariant | Keeping them would bring the card schemes' audits |
| A deposit is the first night's rate | Formula | It covers the night most often lost to a no-show |

## Kinds of rule

Every rule is one of seven kinds. Ask in order: a rule's kind is the first
that fits, so a rule that seems to be two is the earlier one.

| Kind | It says | Such as | Its body gives, and its evidence checks |
| --- | --- | --- | --- |
| **Authority** | Who may do something, approve it or decide it | Only a manager can waive a cancellation fee | Who may, and what happens for everyone else: one allowed and one refused |
| **Formula** | How an amount, date, count or score is worked out, with its rates, caps and exemptions | A deposit is the first night's rate; City tax stops after seven nights | The formula and a worked example, its edges included |
| **Consequence** | When something happens, what must follow, and by when | A late cancellation costs the first night | What sets it off and what follows: one case either side of its condition |
| **Lifecycle** | What may happen to something at a stage of its life | A closed bill can't change | The stages it covers and what ends them: what's allowed and refused at each |
| **Eligibility** | Who or what qualifies for something, or is left out of it | Only named guests' bills go to a company | What qualifies and what doesn't: one in and one out |
| **Limit** | A bound on how much, how many or how long | A company can't go over its credit limit; A stay is at least one night | The bound, and which side of it is allowed: at the bound and just past it |
| **Invariant** | Something always or never true of the business, whatever happens | A room can't be double-booked; Moving charges keeps the total | What it covers, and the cases most likely to break it |

The order settles what overlaps. A cap or an exemption that's part of
working out an amount, such as children paying no city tax, is a formula,
not a limit or an eligibility: a limit bounds what's allowed, not a step in
a sum. Invariant comes last because it's what a rule is when nothing more
specific fits.

An edge case isn't a kind. Every kind has them, and its body settles them.
An exception with a reason of its own is a rule of its own, of whichever kind
fits. One that's part of how a rule is defined, such as a manager waiving a
cancellation fee, stays in that rule's body.

## Rule or something else

Ask, in order:

- **Could whoever decides the product's rules change it just by deciding
  to?** If not, it comes from outside, and it's a
  [constraint](constraint.md): a law, a contract, a policy set elsewhere, or
  a fact. Capabilities follow a constraint as they do a rule, so it isn't
  written again as a rule. A rule respects a constraint when it promises
  something more specific to keep to it.
- **If the software did otherwise, would that be a bug, or better in some
  way we gave up for something we value more?** A rule is the first: something the software is
  wrong to break, in either direction. Charging for a cancellation 72 hours
  ahead cheats the guest, and waiving the fee a day ahead costs the hotel. A
  booking that holds one room, not several, is the second, a
  [tradeoff](tradeoff.md): a booking holding two rooms would serve families
  better, and nothing would be wrong. A limit we mean to lift is a
  [gap](gap.md), and one nobody has settled yet an
  [open decision](open-decision.md), as
  [one thing, one doc](doc.md#one-thing-one-doc) lays out.
- **Is it about the business, whatever the software looks like and however
  it's built?** A rule stays true through a redesign or a rewrite. How one
  capability goes about its job for the people using it, such as which
  bookings a calendar shows first, is what that
  [capability](capability.md) does, said in its description or body. How the
  code keeps a rule, such as a unique index, belongs to the
  [component](component.md) or [mechanism](mechanism.md) that builds it, and
  points at the rule as evidence.
- **Is the reason a technical one?** It's still a rule if the business would
  call the software wrong for breaking it, and its description says the
  reason, such as uploads stopping at 10 MB to keep storage costs down. A
  limit that exists only because of how it was built is a tradeoff or a gap.
- **Is it what a word means?** "A child is a guest under 16" is a
  [concept](concept.md). Rules use it: "children pay no city tax".

A rule isn't a preference, a default or a guideline. It holds every time, for
everyone it covers, and software that lets it be broken is wrong. Something
that's only usually true, that someone can choose to override, or that's
still being decided isn't a rule. Write it as what the capability does, or as
an [open decision](open-decision.md), until the business commits to it. When
the business does allow an exception, such as a manager waiving a cancellation
fee, the exception is part of the rule, and the rule still holds every time.

### Rule or capability

A [capability](capability.md) is a result someone gets. A rule is what must
be true of that result, whoever produces it and however. "Calculate tax"
isn't a capability, for two reasons:

- **It's a step, not a result.** Nobody comes to the software to calculate
  tax. They come to bill a stay, quote a booking or refund a cancellation,
  and the tax is worked out in each.
- **Its formula holds in several capabilities.** Written in one
  capability's body, the others would copy it or go without, the copies
  would drift, its evidence would be about one of them, and a gap such as
  refunds not giving the tax back would have no rule to affect.

So billing a guest for their stay is the capability, and it follows the
rules saying how city tax is worked out, which respect the constraint that
the city's tax is owed. Even in a product whose result is the tax, such as a
tax service whose merchants get the tax due on a sale, the capability says
who gets what, and its rates, caps and exemptions are rules, or constraints
where a law sets them.

| Ask | A capability | A rule |
| --- | --- | --- |
| Would someone ask for it by itself? | Yes | No: it applies while something else happens |
| Is it still true with no software, done by hand? | No: it's what the software does | Yes: it's how the business runs |
| Does it have a level? | Yes | No: a standing on each capability that follows it |
| How is it named? | Who does what: Bill a guest for their stay | What must hold: City tax stops after seven nights |

## Said once

A rule is written once, as a rule, and nothing else says it again:

- **Not as a tradeoff.** A choice is a tradeoff or a rule, never both: the
  question above has one answer. A choice we made isn't written as a
  tradeoff and again as the rule that follows from it.
- **Not as a constraint.** A rule that only says what a constraint says
  isn't written: capabilities follow the constraint.
- **Not in a capability's body.** A capability lists the rules it follows
  rather than saying them again, and never holds a formula or a threshold
  of its own.

## It belongs to the product

A rule belongs to the product as a whole, not to a capability, a feature or
an [area](area.md). A capability refers to the rules it follows, and that's
the only link between a rule and the product:

- **A rule can apply to many capabilities**, in one feature or several. It's
  written once and applies to every [capability](capability.md) that lists
  it. No double-booking applies to room booking and group bookings in
  Reservations, and to check-in in Front desk.
- **A feature has no rules of its own.** Its rules are the ones its
  capabilities follow. Features don't list rules, and `state.json` doesn't
  either: a reader works them out from the feature's capabilities.
- **It keeps its ID as capabilities start or stop following it.**
- **Its [evidence](evidence.md) is the rule's, wherever it applies.** What
  verifies no double-booking is about every capability that follows it, even
  if it only goes through room booking.
- **Its ID is one across the product.** Any capability, in any feature,
  area or project, follows it by naming it, so one rule can govern work that
  crosses parts of the business. Two rules that say different things have
  different IDs.
- **No gap, tradeoff or open decision is on it.** A rule is decided once
  its doc exists. Where a capability doesn't hold to it yet, that's a
  [gap](gap.md) on the capability, which affects the rule, and the rule
  shows it.

## Following it claims it holds

For each capability that follows it, a rule has a standing:

- **Not held**, when a gap on the capability affects it.
- **Held with evidence**, when anything verifies or implements it.
- **Held on trust**, when no gap affects it and nothing points at it.

A gap wins over evidence. A rule written before it's built is followed with a
gap affecting it, on the capabilities that don't hold to it yet, and closing
the gap leaves the rule in place.

## How it's written

A rule is one doc whose `docqet` is `rule`. Its frontmatter, in order, is
`docqet`, `id`, `name`, `kind`, `description`, `uses` and `respects`:

- **`name`** is the rule, said as something that must be true: it finishes
  "It must always be true that…" as a sentence, in a few words.
- **`kind`** is one of `authority`, `formula`, `consequence`, `lifecycle`,
  `eligibility`, `limit` and `invariant`: the first of them that fits, as
  [kinds of rule](#kinds-of-rule) says. A rule with none, or one there
  isn't, is `invalid-frontmatter`.
- **`description`** states the rule exactly, in at most 200 characters:
  what the name's words mean here, its condition and its numbers. It says why
  the rule holds where that isn't obvious, so whoever meets a case it didn't
  foresee can judge it.
- **`respects`**, optional, lists the [constraints](constraint.md) it's there
  to keep to, by promising something more specific: "card numbers are never
  kept" respects the card schemes' audits. A rule that would only say what
  the constraint says isn't written: capabilities follow the constraint
  instead. Many rules respect none.
- **Its body**, if it has one, says what the description can't: a word only
  this rule needs defined, the edge cases it settles, worked examples, and
  the reason at length where it needs more than a clause.

### Its name

A rule's name is a claim, so it keeps the words a claim needs, as "A closed
bill can't change" does, where a problem's headline would leave them out.
It's the rule in the business's words, and its number where the number is
the rule, such as 48 hours or seven nights. Its ID stays the same if the
number changes.

| Not | But | Because |
| --- | --- | --- |
| Double booking | A room can't be double-booked | A topic isn't a claim |
| Prevent double bookings | A room can't be double-booked | An instruction to the software isn't something true of the business |
| The system rejects overlapping reservations | A room can't be double-booked | How it's enforced is evidence, not the rule |
| Rooms should not be double-booked | A room can't be double-booked | "Should" is a preference, and a rule holds every time |
| Cancellations under 48 hours are charged the first night with its city tax, unless a manager waives it | A late cancellation costs the first night | The detail is the description's and the body's |
| A deposit is the first night | A deposit is the first night's rate | A formula's name says what it's worked out from |
| Room never double-booked | A room can't be double-booked | A claim keeps the words a claim needs |
| Guests under 16 are children | A concept, not a rule | It says what a word means |

### Its edges and examples are its evidence

A rule is only as good as the test that would fail if the software broke
it. If no test could, it's too vague to be a rule. So its description and
body settle what a test needs to know: what "late" means, which side of 48
hours exactly 48 hours falls on, what a stay of no nights does, what happens
to a guest who turns 16 during their stay. Each worked example in its body
is a case its evidence can check, and a Gherkin `Rule:` with its `Example:`s
says the same thing as a test.

### An example

Its ID is its `id` field, such as `no-double-booking`, so it stays the same if
the file moves. Rules can be kept in folders of their own, such as one for
each topic, like `rules/booking/`, but never one for a capability or a
feature. The folders are for people and mean nothing to tools.
[`late-cancellation-fee.md`](../../examples/hotel-bookings/docqet/rules/cancellations/late-cancellation-fee.md):

```markdown
---
docqet: rule
id: late-cancellation-fee
name: A late cancellation costs the first night
kind: consequence
description: >-
  A booking cancelled less than 48 hours before check-in is refunded all but
  its first night, since the room usually can't be rebooked so late.
uses: [concept:booking]
---

A booking cancelled exactly 48 hours before check-in is refunded in full, as
[free cancellation](free-cancellation-window.md) says.
```

Capabilities follow it by listing it, as cancelling a booking does with
`follows: [rule:free-cancellation-window, rule:late-cancellation-fee]`.
Places in the repository point at a rule as evidence, such as this Gherkin
rule, whose second example is the edge its sibling's body settles:

```gherkin
  # docqet:verifies rule:free-cancellation-window
  Rule: Cancelling 48 hours ahead is free

    Scenario: Cancelling exactly 48 hours ahead is refunded in full
      Given a booking checking in on 10 December at 15:00, paid 300
      When the clerk cancels it on 8 December at 15:00
      Then the guest is refunded 300
```
