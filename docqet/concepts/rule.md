---
docqet: concept
id: rule
name: Rule
description: >-
  A constraint on the solution that must always hold: a product rule on what
  the software does, or a technical rule on how it's built.
confused-with:
  - concept: "concept:open-decision"
    summary: >-
      something not committed to yet. It becomes a rule once someone decides.
  - concept: "concept:concept"
    summary: >-
      what a word means. A rule says what must hold, in those words: "a child is a guest under 16" is a concept, and "children pay no city tax" a rule using it.
  - concept: "concept:tradeoff"
    summary: >-
      a choice we made. If the software did otherwise than a rule, that would be a bug; if it did otherwise than a tradeoff, that would be better in some way we gave up for something we value more.
  - concept: "concept:capability"
    summary: >-
      a result someone gets, at a level. A rule is what must be true of that result in every capability that produces it, so a formula is a rule, never part of a capability.
---

Software that breaks a rule is wrong, however good the reason. Each rule says
what must hold, and why where that isn't obvious, and nothing about how the
code enforces it.

| A rule | Its kind | Why it must hold |
| --- | --- | --- |
| A room can't be double-booked | Product | Two guests can't share a room they each paid for |
| A late cancellation costs the first night | Product | The room usually can't be rebooked at such short notice |
| Invoice numbers run in sequence | Product, from tax law | The tax office can tell that no invoice is missing |
| Only the ledger writes to a bill | Technical | No other code can change a closed bill or a charge already made |
| A migration never breaks the release still running | Technical | The old release is still serving guests while a migration runs |

## Product or technical

Every rule is one of two kinds, by what it constrains:

- **A product rule** is on what the software does. Someone using the
  software, or running the business, could notice it broken without seeing
  the code or how it runs. It's often called a business rule.
  [Capabilities](capability.md) follow it.
- **A technical rule** is on how the software is built or run. Only someone
  working on the code, or running it, could notice it broken.
  [Mechanisms](mechanism.md) and [components](component.md) follow it.

**It's what the rule is about, never who set it.** An engineer can set a
product rule, such as a guest never being told which other guests are
staying, and a client's contract can set a technical one, such as guests'
data staying in one country. Nor is it the reason: uploads stopping at 10 MB
to keep storage costs down is a product rule, since whoever uploads a file
notices.

**It's written down, not worked out.** Whoever writes a rule chooses its
kind, and it decides what can follow the rule, what kind of
[gap](gap.md) can affect it, and where it's shown: product rules beside the
features, and technical rules beside the mechanisms and components.

## Where it comes from

Most rules are the business's own or the team's, which could decide
differently tomorrow. Some come from outside: a law, a contract, or a policy
set elsewhere. Such a rule says so in its `source`, so nobody changes it
thinking it's theirs to change, and can cite the clauses it comes from in its
`references`. It's otherwise like any other rule.

The question is whether the business that owns the software, or the team that
builds it, could change the rule just by deciding to. The hotel can rewrite
its cancellation terms, so a late cancellation costing the first night has no
source. It can't rewrite tax law, so invoice numbers running in sequence does.

A law, contract or standard with many clauses is never one rule. Each thing
it makes the software do is a rule of its own, with the same source.

## Rule or something else

Ask, in order:

- **If the software did otherwise, would that be a bug, or better in some
  way we gave up for something we value more?** A rule is the first:
  something the software is wrong to break, in either direction. Charging for
  a cancellation 72 hours ahead cheats the guest, and waiving the fee a day
  ahead costs the hotel. A booking that holds one room, not several, is the
  second, a [tradeoff](tradeoff.md): a booking holding two rooms would serve
  families better, and nothing would be wrong. A limit we mean to lift is a
  [gap](gap.md), and one nobody has settled yet an
  [open decision](open-decision.md), as
  [one thing, one doc](doc.md#one-thing-one-doc) lays out.
- **Is it a technology or a limit the team happened to choose?** Keeping
  bookings in Postgres is a choice another database would do as well for, so
  it's a tradeoff if something better was given up, and nothing otherwise. A
  technical rule is one the software would be wrong to break: code that wrote
  to a bill without the ledger would be a bug, whatever it was for.
- **Is it how code should be written?** A convention or a style belongs to
  the project's own instructions, or a linter. The software isn't wrong for
  breaking it, only harder to work on.
- **Is it how one capability goes about its job, or how the code keeps
  another rule?** Which bookings a calendar shows first is what that
  [capability](capability.md) does, said in its description or body. A unique
  index that keeps a room from being double-booked belongs to the
  [component](component.md) or [mechanism](mechanism.md) that builds it, and
  points at the rule as evidence.
- **Is it a fact, rather than something the software could break?** That
  people can read only some of a product's repositories is how the world is.
  It belongs in the [problem](problem.md) it causes, and what the software
  must do about it is the rule.
- **Is it what a word means?** "A child is a guest under 16" is a
  [concept](concept.md). Rules use it: "children pay no city tax".

A rule isn't a preference, a default or a guideline. It holds every time, for
everyone it covers. Something that's only usually true, that someone can
choose to override, or that's still being decided isn't a rule. Write it as
what the capability does, or as an [open decision](open-decision.md), until
someone commits to it. When an exception is allowed, such as a manager
waiving a cancellation fee, the exception is part of the rule, and the rule
still holds every time.

### Rule or capability

A [capability](capability.md) is a result someone gets. A product rule is what
must be true of that result, whoever produces it and however. "Calculate tax"
isn't a capability, for two reasons:

- **It's a step, not a result.** Nobody comes to the software to calculate
  tax. They come to bill a stay, quote a booking or refund a cancellation,
  and the tax is worked out in each.
- **Its formula holds in several capabilities.** Written in one
  capability's body, the others would copy it or go without, the copies
  would drift, its evidence would be about one of them, and a gap such as
  refunds not giving the tax back would have no rule to affect.

So billing a guest for their stay is the capability, and it follows the
rules saying how city tax is worked out. Even in a product whose result is
the tax, such as a tax service whose merchants get the tax due on a sale, the
capability says who gets what, and its rates, caps and exemptions are rules,
with a source where a law sets them.

| Ask | A capability | A product rule |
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
- **Not in what follows it.** A capability, mechanism or component lists the
  rules it follows rather than saying them again, and a capability never
  holds a formula or a threshold of its own.
- **Not as both kinds.** A product rule and the way the code keeps it aren't
  two rules: the second is evidence for the first.

## It belongs to the product

A rule belongs to the product as a whole, not to a capability, a feature, an
[area](area.md) or a component. What follows it refers to it, and that's the
only link between a rule and the rest:

- **A product rule can apply to many capabilities**, in one feature or
  several. It's written once and applies to every
  [capability](capability.md) that lists it. No double-booking applies to room booking and group bookings in
  Reservations, and to check-in in Front desk.
- **An area can follow one for all its features**, when every feature in it
  keeps to it, as [area](area.md#rules-every-feature-keeps-to) says. The rule
  is written once, and no capability has to list it.
- **A feature has no rules of its own.** Its rules are the ones its
  capabilities follow, and those its area does. Features don't list rules,
  and `state.json` doesn't either: a reader works them out.
- **A technical rule can apply to many mechanisms and components**, the same
  way. One that holds across a whole project is followed by the mechanism
  that says how it's done.
- **A product rule has to be followed.** One no capability or area follows
  governs nothing, and is an `unlinked-rule` [finding](finding.md). In a
  [product](product.md), any project's capability or area will do: one this
  project's own don't follow is an advisory `followed-elsewhere` until the
  whole product is checked. A technical rule
  can be written before anything that would follow it is built, so one
  nothing follows yet is `kept-by-nothing`, which is only advice.
- **It keeps its ID as what follows it changes.**
- **Its [evidence](evidence.md) is the rule's, wherever it applies.** What
  verifies no double-booking is about every capability that follows it, even
  if it only goes through room booking. Where each follower keeps a rule with
  code of its own, as separate games do, an annotation can say
  [which it's about](annotation.md#scope).
- **Its ID is one across the product.** Anything that follows it, in any
  feature, area or project, does so by naming it, so one rule can govern work that
  crosses parts of the business. Two rules that say different things have
  different IDs.
- **No gap, tradeoff or open decision is on it.** A rule is decided once
  its doc exists. Where what follows it doesn't hold to it yet, that's a
  [gap](gap.md) on the follower, which affects the rule, and the rule shows
  it: a product gap on a capability, or a technical gap on a mechanism or
  component.

## Following it claims it holds

For each doc that follows it, a rule has a standing:

- **Not held**, when a gap on that doc affects it.
- **Held with evidence**, when anything verifies or implements it there:
  evidence with no [scope](annotation.md#scope), or with one that covers that
  doc.
- **Held on trust**, when no gap affects it and no evidence covers it.

**A feature has one too, on each rule its [area](area.md) follows.** It's not
held when a gap on any of its started capabilities affects the rule, and held
with evidence when evidence covers the feature, its area or any of its started
capabilities. A draft claims nothing yet, so it doesn't count, and a feature
whose capabilities are all drafts has no standing.

A gap wins over evidence. A rule written before it's built is followed with a
gap affecting it, on whatever doesn't hold to it yet, and closing the gap
leaves the rule in place.

## How it's written

A rule is one doc whose `docqet` is `rule`. Its frontmatter, in order, is
`docqet`, `id`, `name`, `kind`, `description`, `source`, `references` and
`uses`:

- **`name`** is the rule, said as something that must be true: it finishes
  "It must always be true that…" as a sentence, in a few words.
- **`kind`** is `product` or `technical`, as
  [product or technical](#product-or-technical) says. A rule with neither is
  `invalid-frontmatter`.
- **`description`** states the rule exactly, in at most 200 characters:
  what the name's words mean here, its condition and its numbers. It says why
  the rule holds where that isn't obvious, so whoever meets a case it didn't
  foresee can judge it.
- **`source`**, optional, is the law, contract or policy it comes from, for a
  rule [from outside](#where-it-comes-from). Left out, the rule is the
  business's or the team's own.
- **`references`**, optional, lists the documents or clauses it comes from,
  each with a `name` and, where it can be read online, a `url`, always http
  or https.
- **`uses`**, optional, lists the [concepts](concept.md) its words are.
- **Its body**, if it has one, says what the description can't: a word only
  this rule needs defined, the edge cases it settles, worked examples, and
  the reason at length where it needs more than a clause. `docqet guide rule
  --body` says what it needs for each thing a rule can say, such as a
  formula, a limit or who may do something.

### Its name

A rule's name is a claim, so it keeps the words a claim needs, as "A closed
bill can't change" does, where a problem's headline would leave them out.
A product rule's is in the business's words, with its number where the number is
the rule, such as 48 hours or seven nights. Its ID stays the same if the
number changes.

| Not | But | Because |
| --- | --- | --- |
| Double booking | A room can't be double-booked | A topic isn't a claim |
| Prevent double bookings | A room can't be double-booked | An instruction to the software isn't a claim |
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
kind: product
description: >-
  A booking cancelled less than 48 hours before check-in is refunded all but
  its first night, since the room usually can't be rebooked so late.
uses: [concept:booking]
---

A booking cancelled exactly 48 hours before check-in is refunded in full, as
[free cancellation](free-cancellation-window.md) says.
```

Capabilities follow it by listing it, as cancelling a booking does with
`follows: [rule:free-cancellation-window, rule:late-cancellation-fee]`. An
area follows one for all its features the same way. A
component follows a technical rule so too, as
[`ledger.md`](../../examples/hotel-billing/docqet/components/ledger.md) does
with `follows: [rule:only-the-ledger-writes-to-a-bill]`.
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
