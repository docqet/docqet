---
docqet: concept
id: component
name: Component
description: >-
  One part of the code, and what to know before changing it, named the way the
  code names it.
confused-with:
  - concept: "concept:mechanism"
    summary: >-
      how something works across the whole project, applying to every capability it serves without listing them.
  - concept: "concept:capability"
    summary: >-
      a result of value. A component's scope follows the code, so it rarely lines up with one capability.
  - concept: "concept:archetype"
    summary: >-
      the kind of thing a component is, such as a CLI or a job. Many components share one archetype.
---

Hotel Bookings'
[bookings](../../examples/hotel-bookings/docqet/components/bookings.md)
component is where a room is held and no double-booking is enforced. Its scope
follows the code, not the [capability](capability.md), so one component can
serve several capabilities: bookings serves room booking, group bookings and
check-in. Hotel Billing's
[ledger](../../examples/hotel-billing/docqet/components/ledger.md) is one
too, though five capabilities rely on it, since it's one place in the code.
Something that works across the whole project, such as deployment, is a
[mechanism](mechanism.md) instead.

A component is a technical doc, as a mechanism is: it lists the capabilities
that rely on it, and the outcomes from the
[stability rubric](rubric.md) it meets. Technical [gaps](gap.md),
[tradeoffs](tradeoff.md) and [open decisions](open-decision.md) can be on
it, each a doc of its own that names it in `on`. What it holds, and what it
leaves to the code, is in
[how it's built](../areas/intent-as-code.md#how-its-built). Most parts of the code
need none.

## Big components and their parts

A component can be within one bigger component, so someone new to the code
can start from the few big parts that run, such as a CLI, a server and a web
app, and go down into the parts inside each. Docqet's own server is a
component, and its indexer and checker are components within it.

- **One bigger component at most.** How it's built is a tree: each
  component is within one component, or none. Something that cuts across
  many parts is a [mechanism](mechanism.md), not a component within several.
- **Its parts are worked out**, from the components that name it.
- **What's missing in its parts shows on it.** A big component shows its own
  gaps and those of every part within it, so what's left in the server shows
  on the server.
- **It names the [archetype](archetype.md) it is** with `is`, such as a
  service or a web app. A part is its bigger component's archetype unless it
  names its own, so the indexer is a service because the server is. Each
  capability shows the archetypes of the components that serve it: what
  kinds of thing build it.
- **Nesting is optional.** A component within nothing is a big part of its
  own, and a small project needs no big parts at all.

## How it's written

A component is a doc whose `docqet` is `component`. Its frontmatter, in order, is `docqet`, `id`, `name`, `description`,
`within`, `is`, `serves`, `follows` and `meets`. Its body is how it works,
as a mechanism's is: the how that capabilities, features and rules never
say, such as why a page opens what's clicked beside what's shown rather than
in place of it. A choice that gives something up is a technical
[tradeoff](tradeoff.md) on it, which the body names rather than saying
again.

- **`id`** is its project's own: another project of the product can have a
  component with the same ID, and it's another component, as
  [product](product.md#technical-docs-are-each-projects-own) says.
- **`within`**, optional, names the one bigger component it's part of:
  `within: component:server`. A component within itself, through its parts,
  is `invalid-frontmatter`.
- **`is`**, optional, names the [archetype](archetype.md) it is:
  `is: archetype:service`. Leave it out on a part that is what its bigger
  component is.
- **`serves`** lists the capabilities that rely on it. It's the only
  link between the technical docs and the product. A mechanism has none.
- **`follows`**, optional, lists the technical [rules](rule.md) it keeps to,
  such as only the ledger writing to a bill. A product rule is followed by
  the capabilities it's true of, and this points at it as evidence.
- **It names no code**, as a mechanism doesn't: its entry points say
  `docqet:implements component:bookings`.

[`bookings.md`](../../examples/hotel-bookings/docqet/components/bookings.md),
with the gap
[`clashes-logged-as-unknown`](../../examples/hotel-bookings/docqet/gaps/clashes-logged-as-unknown.md)
and the tradeoff
[`constraint-not-lock`](../../examples/hotel-bookings/docqet/tradeoffs/constraint-not-lock.md)
on it:

```markdown
---
docqet: component
id: bookings
name: Bookings
description: >-
  Where a room is held for a stay, and where no double-booking is enforced.
serves: [capability:room-booking, capability:group-bookings, capability:check-in]
---

The app checks the room is free (`assertRoomFree`) so it can tell the clerk
why it can't be booked. The bookings table's exclusion constraint is what
actually guarantees it, since two clerks can pass the app's check at the same
moment.

A stay is a half-open date range: the check-out date isn't a night of the
stay. `daterange` in Postgres is half-open by default, and `overlaps` in the
app agrees with it.
```
