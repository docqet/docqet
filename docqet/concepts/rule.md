---
docqet: concept
id: rule
name: Rule
description: >-
  A business rule: a promise the software keeps while its capabilities do
  their jobs, which the business decided and could decide differently. It's
  something that must always be true, or must never happen, in the
  business's words, such as "a room can't be double-booked" or "cancelling
  48 hours ahead is free".
confused-with:
  - concept: "concept:open-decision"
    summary: >-
      something not committed to yet. It becomes a rule once the business decides.
  - concept: "concept:concept"
    summary: >-
      what a word means. A rule says what must hold, in those words.
  - concept: "concept:constraint"
    summary: >-
      a rule that comes from outside, which the business couldn't change by deciding to, such as a law. Capabilities follow it as they do a rule.
  - concept: "concept:tradeoff"
    summary: >-
      a choice we made with a drawback we'd remove if it cost nothing. Breaking a rule is a bug; doing better than a tradeoff is a new choice.
---

Each rule says what it is and why, and nothing about how the code enforces it.

| A business rule | Why the business holds to it |
| --- | --- |
| A room can't be double-booked | Two guests can't share a room they each paid for |
| Cancelling 48 hours ahead is free | The hotel's terms let guests change their plans |
| A late cancellation costs the first night | The room usually can't be rebooked at such short notice |
| Card numbers are never kept | Keeping them would bring the card schemes' audits |

## Rule, constraint or tradeoff

- **Could whoever decides the product's rules change it just by deciding
  to?** If not, it comes from outside, and it's a
  [constraint](constraint.md): a law, a contract, a policy set elsewhere, or
  a fact. Capabilities follow a constraint as they do a rule, so it isn't
  written again as a rule. A rule respects a constraint when it promises
  something more specific to keep to it.
- **Would anyone be glad if it stopped holding?** Then it isn't a rule. A
  booking that holds one room, not several, is a
  [tradeoff](tradeoff.md): families would be glad to book two rooms at
  once, and nothing would be wrong. A limit nobody chose yet is a
  [gap](gap.md). A rule is something the software is wrong to break, in
  either direction: charging for a cancellation 72 hours ahead cheats the
  guest, and waiving the fee a day ahead costs the hotel.
- **Is the reason a technical one?** It's still a rule if the business would
  call the software wrong for breaking it, and its `why` says the reason,
  such as uploads stopping at 10 MB to keep storage costs down. A limit that
  exists only because of how it was built is a tradeoff.

A rule isn't a preference, a default or a guideline. It holds every time, for
everyone it covers, and software that lets it be broken is wrong. Something
that's only usually true, that someone can choose to override, or that's
still being decided isn't a rule. Write it as what the capability does, or as
an [open decision](open-decision.md), until the business commits to it. When
the business does allow an exception, such as a manager waiving a cancellation
fee, the exception is part of the rule, and the rule still holds every time.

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
`docqet`, `id`, `name`, `uses`, `respects` and `why`:

- **`name`** is the rule in a few words.
- **`respects`**, optional, lists the [constraints](constraint.md) it's there
  to keep to, by promising something more specific: "card numbers are never
  kept" respects the card schemes' audits. A rule that would only say what
  the constraint says isn't written: capabilities follow the constraint
  instead. Many rules respect none.
- **`why`** says why the rule holds, so whoever meets a case it didn't foresee
  can judge it.
- **It has no `description`.** Its body, if it has one, states the rule in
  full where the name doesn't say it all, and gives examples or how it plays
  out.

Its ID is its `id` field, such as `no-double-booking`, so it stays the same if
the file moves. Rules can be kept in folders of their own, such as one for
each topic, like `rules/booking/`, but never one for a capability or a
feature. The folders are for people and mean nothing to tools.
[`no-double-booking.md`](../../examples/hotel-bookings/docqet/rules/booking/no-double-booking.md):

```markdown
---
docqet: rule
id: no-double-booking
name: A room can't be double-booked
uses: [concept:booking, concept:room]
respects: [constraint:one-stay-a-room-a-night]
---

Two bookings for the same room can't share a night. A cancelled booking no
longer holds its nights.
```

[`late-cancellation-fee.md`](../../examples/hotel-bookings/docqet/rules/cancellations/late-cancellation-fee.md)
says why:

```yaml
why: The room usually can't be rebooked at such short notice.
```

Capabilities follow it by listing it, as room booking does with
`follows: [rule:no-double-booking, ...]`. Places in the repository point at it
as evidence, such as this Gherkin rule:

```gherkin
  # docqet:verifies rule:no-double-booking
  Rule: A room can't be double-booked
```
