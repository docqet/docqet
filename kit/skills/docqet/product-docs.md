# Product docs

Written in the business's words, for anyone with a stake in the software.
They never name the implementation.

## Area: `docqet: area`

A grouping of features, so a large product can be seen a part at a time. It
has no language of its own: rules and concepts are the product's, whatever
area uses them. Features name their area; small projects can have none.

```yaml
---
docqet: area
id: guest-stays
name: Guest stays
description: Looking after guests from their booking to their check-out.
---
```

A question about the area as a whole, whose answer becomes a rule or
concept, is a decision on it. A choice across all of it is a tradeoff on it.

## Feature: `docqet: feature`

A part of what the product offers, such as Reservations: what someone comes
to the software for, and would name. It keeps its identity as capabilities
come and go. If work produces a new result in a part the product already has,
it's a capability of that feature. If it gives the product a new part, it's a
new feature. Work that only changes how something is built is neither.

Name it with a noun: the part of the product it is, the concept or job
people know it by, such as Reservations, Housekeeping or Payments. A verb
phrase, such as "Take bookings", is one of its capabilities, and "the booking
screen" is how something's delivered.

```yaml
---
docqet: feature
id: reservations
name: Reservations
description: Taking bookings and handling changes to them, before the guest arrives.
within: area:guest-stays   # optional: the area it's in
solves:                    # why it exists; its personas are its problems'
  - problem: problem:room-given-to-two-guests
    how: Clerks see every night of a stay at once before they book a room.   # optional
    through: [capability:room-booking]   # optional: when the answer doesn't rely on all its capabilities
  - problem:late-cancellations-leave-rooms-empty   # just the problem, when there's nothing more to say
---
```

**It says which problems it solves**, because a problem is solved by a
feature's capabilities together, not by one of them. Each is the problem,
with `how`, a sentence on how the feature solves it, and `through`, the
capabilities in it the answer relies on, when it's not all of them: the one
that answers the problem and those it needs. Without `through`, every
capability in the feature solves the problem. A draft named in `through`
holds the claim back: only the drafts solve it until they start. A feature
that solves no problem yet is an advisory finding: shown, but never failing
`docqet check`, and it serves nobody until it solves one.

A feature has no level, rules or gaps. Its maturity and readiness come from
its capabilities, its rules are theirs, and a capability it lacks is a draft
capability. A capability we've decided not to
build is a tradeoff on it, and a question about it is a decision on it, each a
doc of its own: see [gaps-and-decisions.md](gaps-and-decisions.md). Its capabilities name it; it lists
none, and readers show them by name.

## Capability: `docqet: capability`

One result the product produces, part of how its feature solves its
problems, and the only doc with a stability level.

- **Name it with a verb phrase**, an imperative saying what someone can do in
  its feature, or what the software does there: Book a room, Cancel a
  booking, Run the night audit. Its feature is the noun, so the two read
  together: Reservations: Book a room. Not a noun ("Room booking"), a step
  ("Pick dates"), a screen ("Booking page") or a quality ("Fast booking").
- **Make it one action.** Booking a room, moving a booking and cancelling
  one are three capabilities, never "Manage bookings": adding, changing and
  removing something are usually three. The steps toward the action, such
  as seeing which rooms are free, are part of it. When two personas would
  take different parts of it, or the software does a part on its own, such
  as working out what a finished job earns, each part is a capability of
  its own, and the software's names nobody in `used-by`. Lumped, a
  capability hides who does what, under which rules, and how ready each part
  is.
- **Its description says in more detail how it's used**, in a sentence or
  two: who does what ("Clerks book a free room for a guest's stay, picking the
  dates and seeing which rooms are free"), what can be done with it ("Gaps can
  be viewed together, searched, and sorted by their risk"), or what the
  software does ("The software closes each business day overnight").

```yaml
---
docqet: capability
id: room-booking
name: Book a room
description: Clerks book a free room for a guest's stay.
stability: beta      # required: draft, prototype, alpha, beta or ga
within: feature:reservations   # optional: the feature it's in, at most one
used-by: [persona:front-desk-clerk]   # the personas who take its action themselves
included-in: []
follows: [rule:no-double-booking, rule:minimum-stay]   # the rules and constraints it keeps to
uses: [concept:booking]
---

# Includes

- Clerks book a room for a guest on the phone, as they would at the desk.
```

`used-by` names the personas who use it: those who take its action
themselves, a direct relationship. Its description usually says who already
("Clerks book…"), so name the persona it means. One the software runs names
none. A persona's readiness counts only the capabilities they use, so one
nobody names in `used-by` has none.

Who it serves is another thing, worked out, never written: the personas
who have a problem it solves, directly, through its feature, or
indirectly, as something that feature's answer relies on, whoever uses it.
Someone who only gets its result is served, not a user: the clerk who sees
a room is ready is served by the housekeeper marking it clean, and the
client waiting on a job by the engineer finishing it. Never name someone in
`used-by` to make them look served.

What a capability doesn't do goes elsewhere: what must always or never happen
is a rule or a constraint, what's missing for now is a gap, what it gives up on
purpose is a tradeoff, and a whole result it doesn't produce yet is another capability, as
a draft. Gaps, tradeoffs and decisions are docs of their own that name the
capability in `on`, and it never lists them. Following a rule or constraint
claims the capability holds to it, unless one of its gaps affects it.

Its body says what else people do with it, the same action in another
situation and never another action, never how it's shown or built:
that's its component's body. An item that's a limit, saying "only",
"never", "can't" or "without", goes where [placing.md](placing.md#said-once)
sends it, a rule, tradeoff or gap, and leaves the body, so it's said once.
Don't write a rule for every limit: most are tradeoffs, or only what the
capability does.

A capability never lists `solves` or `personas`: the problems it solves are
those of its feature's claims that rely on it, and the personas it serves
are theirs, so either field fails the check. One in no feature, or left out of every
`through` in its feature, solves nothing, an advisory finding. Moving an
older project over, move each capability's `solves` to its feature, as one
claim per problem, with `through` naming the capabilities that solved it
when they aren't all of the feature's, write the problems any `personas`
stood for, and name in `used-by` those of them who use it.

## Rule: `docqet: rule`

A business rule: how the business runs, which the software must keep, and
which the business decided, one rule per file. What must or mustn't happen,
how an amount is worked out, what follows when something happens and who
may do what are all rules. One the business couldn't change by deciding to,
such as tax law, is a constraint, in [problem-docs.md](problem-docs.md). If
the software broke a rule, that would be a bug. Where doing otherwise would
be a better product we chose not to pay for, such as a booking holding
several rooms, it's a tradeoff. A rule is about the business, whatever the
software looks like and however it's built: how one capability shows things
is what that capability does, and how the code enforces a rule is its
component's, pointing at the rule with `docqet:implements`. What a word means
is a concept, which rules use. Rules can be kept in folders of their own,
such as one per part of the business, like `rules/booking/`, never one per
capability or feature. The folders mean nothing to tools. A rule's ID
doesn't change as capabilities start or stop following it.

```yaml
---
docqet: rule
id: late-cancellation-fee
name: A late cancellation costs the first night   # the rule, finishing "It must always be true that…"
kind: consequence                                 # required: the first kind below that fits
description: >-
  A booking cancelled less than 48 hours before check-in is refunded all but
  its first night, since the room usually can't be rebooked so late.
uses: [concept:booking]
# respects: optional, the constraints it keeps to by promising something more specific
---

A booking cancelled exactly 48 hours before check-in is refunded in full.
```

- **Its name is a claim**, in a few words: it finishes "It must always be
  true that…" as a sentence, and keeps the words a claim needs, unlike a
  problem's headline. Not "Double booking", a topic, "Prevent double
  bookings", an instruction, "The system rejects overlapping reservations",
  the enforcement, or "Rooms should not be double-booked", a preference,
  but "A room can't be double-booked". Keep a number in it where the number
  is the rule, such as 48 hours.
- **Its description states it exactly**, in at most 200 characters: what the
  name's words mean here, its condition and its numbers, and why it holds
  where that isn't obvious. "Card numbers are never kept" needs its reason;
  "moving charges keeps the total" doesn't.
- **Its body** says what the description can't: a word only it needs, the
  edge cases it settles, worked examples, and a long reason.
- **It's testable.** If no test could fail when the software broke it, it's
  too vague to be a rule. Settle its edges, such as which side of 48 hours
  exactly 48 hours falls on, since those are the cases its evidence checks.
- **Its test waits for its level.** A rule makes a good test, but writing
  the rule doesn't call for one. Write it only once a capability that
  follows the rule is at a level that expects tests. The rule holds to the
  strictest of their levels. Draft and Prototype expect none, and
  `docqet rubric --level <level>` says what the others expect. Annotate any
  test that checks it, as [annotations.md](annotations.md) says.

Every rule needs at least one capability that follows it.

### Kinds of rule

Ask in order. A rule's `kind` is the first that fits, so a rule that seems to
be two is the earlier one:

| Kind | It says | Such as | Its body gives, and its test checks |
| --- | --- | --- | --- |
| `authority` | Who may do something, approve it or decide it | Only a manager can waive a cancellation fee | Who may, and what everyone else gets: one allowed, one refused |
| `formula` | How an amount, date, count or score is worked out, with its rates, caps and exemptions | A deposit is the first night's rate; Children pay no city tax | The formula and a worked example, its edges included |
| `consequence` | When something happens, what must follow, and by when | A late cancellation costs the first night | What sets it off and what follows: one case either side of its condition |
| `lifecycle` | What may happen to something at a stage of its life | A closed bill can't change | The stages and what ends them: what's allowed and refused at each |
| `eligibility` | Who or what qualifies for something, or is left out of it | Only named guests' bills go to a company | What qualifies: one in, one out |
| `limit` | A bound on how much, how many or how long | A company can't go over its credit limit | The bound, and which side is allowed: at it and just past it |
| `invariant` | Something always or never true of the business, whatever happens | A room can't be double-booked; Moving charges keeps the total | What it covers, and the cases most likely to break it |

A cap or exemption inside a sum is a formula, not a limit or an eligibility.
An edge case isn't a kind: every kind has them, in its body. An exception
with a reason of its own is a rule of its own; one that's part of how a rule
is defined stays in its body.

### Rule or capability

A capability is a result someone gets; a rule is what must be true of that
result, in every capability that produces it. "Calculate tax" isn't a
capability: nobody comes to the software for it, they bill a stay or refund
a cancellation, and its formula holds in each of them. Write the capability,
such as Bill a guest for their stay, and the formulas as rules it follows. A
capability's body never holds a formula or a threshold.

## Concept: `docqet: concept`

What a word means in the product. Each word means one thing: where the business
uses one word for two things, they're two concepts with their own IDs, each
naming the other in `confused-with`, such as a booking and a billed stay.

```yaml
---
docqet: concept
id: bill
name: Bill
description: >-
  Everything a guest owes for one stay, and everything they've paid towards
  it.
confused-with:
  - term: Invoice                 # a word that isn't a concept in the docs
    summary: what a company is sent for a month of its staff's bills.
  - concept: concept:payment      # or a link to a concept
    summary: one amount paid towards a bill, not the bill itself.
---
```

The body holds its details: what it's made of, how it relates to other
concepts, and the states it moves through.

## Initiative: `docqet: initiative`

A body of work, so it can be seen on its own, such as the MVP or what comes
after it. It's for the whole project, and cuts across features.

```yaml
---
docqet: initiative
id: busy-season
name: Busy season
description: >-
  Handling full nights: groups, a waitlist, and turning rooms over faster.
for: [persona:front-desk-clerk]   # the personas its work is for
---
```

The body is optional, and can say more, such as what the work is and why.
Capabilities link to it with `included-in`, and it names the personas its
work is for with `for`. It has no level, gaps, tradeoffs or decisions, and no
dates or order. A capability or persona in no initiative shows only when
everything does.

An initiative is a person's call: ask before creating one or adding a
capability or persona to one. Once the work no longer needs seeing on its
own, remove the link from its capabilities and delete the doc.
