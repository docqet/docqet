---
docqet: concept
id: doc
name: Doc
description: >-
  One Markdown file describing one thing: an area, feature, capability, rule,
  concept, entry, persona, problem, initiative, mechanism, component,
  archetype, gap, tradeoff or open decision.
confused-with:
  - concept: "concept:state"
    summary: >-
      what the indexer writes from the docs. Docs are declared; state is derived.
---

Every doc is a Markdown file in two parts: YAML frontmatter, then a body.

```markdown
---
docqet: concept
id: bill
name: Bill
description: >-
  Everything a guest owes for one stay, and everything they've paid towards
  it.
confused-with:
  - term: Invoice
    summary: what a company is sent for a month of its staff's bills.
---

A bill is made of [charges](charge.md) and [payments](payment.md). Its balance
is what's been charged less what's been paid.

## Lifecycle

1. Open
2. Closed

A bill closes when its balance is zero, or when it moves to a company's
account.
```

- **Frontmatter is the doc's structure.** Its name and description, its
  level, its [links](link.md), and the fields its type has, such as a
  persona's role or a rule's kind. Tools read
  it, check it, count it, follow its links and lay it out.
- **The body is free Markdown**, for anything more worth saying, in whatever
  shape suits it: prose, lists, tables, code, images, and headings of the
  author's own. It's optional. No tool reads anything out of it, and readers
  show it as written.

## Frontmatter or body

Something is a frontmatter field when either of these is true:

- **The format defines it.** It has a name and a meaning that every Docqet
  repository shares, such as a persona's `role` or a concept's
  `confused-with`.
- **Something depends on finding it.** A tool or reader computes with it,
  counts it, links to it, checks it or shows it in a set place, such as a
  capability's `stability` or a gap's `impact`.

Everything else is the body. That means:

- **The format never gives the body a structure.** No heading in a body means
  anything to the format or to any tool, and the format never asks for one.
  When part of the body turns out to need a shared meaning, or a tool needs to
  find it, the format adds a field and that part moves into frontmatter. It
  never becomes a heading that tools recognize.
- **Required means frontmatter.** What a doc must say is a required field.
  Only frontmatter is checked, and a doc with no body is complete.
- **No fact is in both.** The body says more than the fields do. It doesn't
  repeat them.
- **Readers don't assume a body's shape or size.** A body can be missing, a
  line or pages long, and hold anything Markdown can. Readers show it whole,
  rendered as Markdown, in a layout that suits any body.
- **Readers show the body as more about the doc.** Its frontmatter comes
  first, as what the doc is, and its body apart from it, as more about it, in
  the same way for every type. The two are never mixed, and a doc with no
  body shows nothing in its place.

[`cancellations.md`](../../examples/hotel-bookings/docqet/capabilities/cancellations.md),
shortened, is complete without its body:

```markdown
---
docqet: capability
id: cancellations
name: Cancel a booking
description: >-
  Clerks cancel a booking when a guest's plans change, and the guest is
  refunded what the cancellation policy allows.
stability: alpha
within: feature:reservations
follows:
  - rule:free-cancellation-window
  - rule:late-cancellation-fee
uses: [concept:booking]
---
```

## Writing frontmatter

- **Field names are kebab case**, like IDs: `confused-with`.
- **Text values are Markdown**, for inline formatting such as code, emphasis
  and links. A relative link resolves from the doc's file, as it does in the
  body. A short value can be plain. A longer one uses `>-`, which folds its
  lines into one paragraph. One with paragraphs or a list uses `|`, which
  keeps its line breaks.
- **A list of sentences is a YAML list**, one string per item, never a
  Markdown list in one string, so each item can be counted and shown alone.

## IDs

Every doc starts its frontmatter by saying what it is: `docqet`, its type,
then `id`, its ID. A [contribution](contribution.md) is the one exception: it
has no ID, and says the capability it's `to` instead. Where its file is says nothing, so its file name and the
folders it's in are the author's to choose and change, and renaming,
moving or regrouping it breaks nothing.

```yaml
---
docqet: capability
id: room-booking
name: Book a room
---
```

Docs can be anywhere in the [project](project.md). The recommended home is
its `docqet/` folder, with a folder per type:

| `docqet`   | Recommended folder      | Example ID                    |
| ---------- | ----------------------- | ----------------------------- |
| area       | `docqet/areas/`         | `guest-stays`                 |
| feature    | `docqet/features/`      | `reservations`                |
| capability | `docqet/capabilities/`  | `room-booking`                |
| rule       | `docqet/rules/`         | `no-double-booking`           |
| concept    | `docqet/concepts/`      | `booking`                     |
| entry      | `docqet/entries/`       | `card`                        |
| persona    | `docqet/personas/`      | `front-desk-clerk`            |
| problem    | `docqet/problems/`      | `room-given-to-two-guests`    |
| initiative | `docqet/initiatives/`   | `busy-season`                 |
| mechanism  | `docqet/mechanisms/`    | `deployment`                  |
| component  | `docqet/components/`    | `bookings`                    |
| archetype  | `docqet/archetypes/`    | `web-app`                     |
| gap        | `docqet/gaps/`          | `calendar-needs-a-mouse`      |
| tradeoff   | `docqet/tradeoffs/`     | `front-desk-bookings-only`    |
| decision   | `docqet/decisions/`     | `early-arrivals`              |
| contribution | `docqet/contributions/` | none: it names the capability it's `to` |

- **`docqet` marks a file as a Docqet doc** and gives its type, one of those
  above. A Markdown file without it isn't a Docqet doc, and nothing reads it.
  A type that isn't one of these is `invalid-frontmatter`.
- **IDs and values are kebab case**: lowercase words joined by hyphens, such
  as `room-booking`, `not-decided` or `ga`. Tools show values with their own
  labels, such as GA for `ga`.
- **A product doc's ID names it across the whole product**, rules and
  concepts included, and it's declared in one project: others link to it by
  ID, and contribute to a capability with a
  [contribution](contribution.md), as
  [product](product.md#declared-once) says. A word that means two things in
  two parts of the business is two [concepts](concept.md), with different
  IDs.
- **A component's, mechanism's, gap's or tradeoff's ID is its project's
  own**, a product gap's or tradeoff's included. Two projects of a product
  can each have `component:api`, and they're two components. Every other
  doc's, an archetype's or a technical decision's included, is one across
  the product.
- **A project has one doc of each type with a given ID.** A second is a
  `duplicate-id` [finding](finding.md), and so is a product doc declared in
  two projects of a product.
- **Name the file after its ID**, as the examples do, so it's easy to find.
  That's a convention: nothing reads a file's name.
- **Changing an ID is a breaking change.** Everything that names it, in its
  project and in others in its product, has to change with it, and the
  indexer reports each one left dangling. Readers show the `name`, so a doc
  can be renamed for people without changing its ID.

## References

Everything else names a doc by its **reference**, its type and ID.

- **A reference names its type**, as `<type>:<id>`, such as
  `rule:no-double-booking`, everywhere one is written: frontmatter links,
  annotations, and `state.json`. A reference reads the same in a doc as in
  code, so searching for one finds everything that names that doc. A link of
  the wrong type for its field, such as a concept in `follows`, is
  `invalid-frontmatter`.

  ```yaml
  follows: [rule:no-double-booking, rule:minimum-stay]
  ```

- **A reference is the same everywhere.** Product doc IDs are one across
  the product, so `rule:closed-bills-dont-change` names the same rule in a
  capability, in an annotation and in another project. A component's,
  mechanism's, gap's or tradeoff's reference names its own project's. A reference with
  `@` and a domain after its ID, as docs once had, is `invalid-frontmatter`
  in a doc and `invalid-annotation` in code.
- **A gap, tradeoff or open decision is named as any doc is**:
  `gap:calendar-needs-a-mouse`, `tradeoff:front-desk-bookings-only` or
  `decision:early-arrivals`. They were once items in the doc they were about,
  named by its reference and a key, such as
  `capability:room-booking#calendar-needs-a-mouse`. That form is still read,
  as the gap, tradeoff or decision whose ID is its key, so old commits can be
  indexed, but it's `invalid-frontmatter` in a doc and `invalid-annotation`
  in code.
- **An outcome's reference** is `outcome:` and its quality, level and own ID:
  `outcome:usability/beta/everyone`. Outcomes are what a level expects, in
  [the stability rubric](rubric.md). The rubric is part of the
  format, so it's the same in every project.
- **A quality's reference** is `quality:` and its ID: `quality:security`.
  Qualities and outcomes are built-in docs: every project has them without
  declaring them, so they have no file, body or evidence, and nothing
  declares one. Anything that shows docs shows them too, and `docqet show`
  looks either up by its reference.

## Name and description

Every doc but a contribution has its `docqet` type and an `id`, then a `name`
and, but for a decision, a `description`, all required:

- **`name`** is what it's called, such as `Book a room`. Areas and features
  are named with nouns, such as `Reservations`, and capabilities with verb
  phrases, as [feature](feature.md) and [capability](capability.md) say. A persona's is the
  invented person's, such as `Maria`, and a rule's is the
  rule in a few words, said as something that must be true.
- **`description`** says what it is, in a sentence or two of at most 200
  characters: for a concept, its definition in the business's words. Readers
  show the name and description wherever the doc appears, so it has to fit
  under the name; anything more is said in the body. A longer one is
  `invalid-frontmatter`. A rule's states it exactly, with
  the reason where it isn't obvious. An [open decision](open-decision.md) has
  none: its `question` says what it is.

What has no name, such as what a concept is confused with, is said in its
`summary` instead: the sentence or two that is the thing itself.

## Doc types

| Type | Frontmatter, in order | Its body, if it has one | Example |
| --- | --- | --- | --- |
| area | `docqet`, `id`, `name`, `description`, `follows` | Anything more about the part of the business | [guest-stays](../../examples/hotel-bookings/docqet/areas/guest-stays.md) |
| feature | `docqet`, `id`, `name`, `description`, `within`, `solves` | Anything more about what it offers | [reservations](../../examples/hotel-bookings/docqet/features/reservations.md) |
| capability | `docqet`, `id`, `name`, `description`, `stability` (required), `within`, `used-by`, `included-in`, `follows`, `uses` | Anything more about what it does, such as what else it includes, or how we'll know it's working | [room-booking](../../examples/hotel-bookings/docqet/capabilities/room-booking.md) |
| rule | `docqet`, `id`, `name`, `kind` (required), `description`, `source`, `references`, `uses` | What the description can't say: a word only it needs, the edge cases it settles, worked examples | [same-day-turnover](../../examples/hotel-bookings/docqet/rules/booking/same-day-turnover.md) |
| concept | `docqet`, `id`, `name`, `description`, `confused-with` | Its details: what it's made of, how it relates to other concepts, and the states it moves through | [booking](../../examples/hotel-bookings/docqet/concepts/booking.md) |
| entry | `docqet`, `id`, `name`, `description`, `is` (required), `within` | What it includes and leaves out, and any list of smaller things | [card](../../examples/hotel-billing/docqet/entries/card.md) |
| persona | `docqet`, `id`, `name`, `description`, `role`, `title`, `image` | Anything more about who they are, such as what they know, their context, what they expect, and what they care about | [front-desk-clerk](../../examples/hotel-bookings/docqet/personas/front-desk-clerk.md) |
| problem | `docqet`, `id`, `name`, `description`, `felt-by` (required) | Anything more about the pain, such as what it costs them or the business, when it happens and what people do about it today | [room-given-to-two-guests](../../examples/hotel-bookings/docqet/problems/room-given-to-two-guests.md) |
| initiative | `docqet`, `id`, `name`, `description`, `for` | Anything more about the work, such as what's in it and why | [busy-season](../../examples/hotel-bookings/docqet/initiatives/busy-season.md) |
| mechanism | `docqet`, `id`, `name`, `description`, `applies`, `follows`, `meets` | How it works | [deployment](../../examples/hotel-bookings/docqet/mechanisms/deployment.md) |
| component | `docqet`, `id`, `name`, `description`, `within`, `is`, `serves`, `follows`, `meets` | How it works | [bookings](../../examples/hotel-bookings/docqet/components/bookings.md) |
| archetype | `docqet`, `id`, `name`, `description` | What it means here for a component to be one, such as what's expected of every one | [web-app](../archetypes/web-app.md) |
| gap | `docqet`, `id`, `name`, `kind` (required), `on` (required), `affects`, `impact`, `likelihood`, `reach`, `description` | Anything more, such as when it bites or what closing it would take | [calendar-needs-a-mouse](../../examples/hotel-bookings/docqet/gaps/calendar-needs-a-mouse.md) |
| tradeoff | `docqet`, `id`, `name`, `kind` (required), `on` (required), `affects`, `description`, `benefit`, `drawback` | Anything more, such as the alternatives weighed | [front-desk-bookings-only](../../examples/hotel-bookings/docqet/tradeoffs/front-desk-bookings-only.md) |
| decision | `docqet`, `id`, `name`, `kind` (required), `on` (required), `affects`, `impact`, `likelihood`, `reach`, `question` | Anything more, such as the options and what each would mean | [early-arrivals](../../examples/hotel-bookings/docqet/decisions/early-arrivals.md) |
| contribution | `docqet`, `to` (required) | Its project's part of the capability, which is all it says (required) | [check-out](../../examples/hotel-billing/docqet/contributions/check-out.md) |

The body column is a suggestion of what's worth writing, not a structure.
Each field is defined by the concept it's about:

- **Every link field reads as a sentence from the doc that writes it**, in
  plain words: a feature *solves* a problem, and a capability is *within* a
  feature, *follows* a rule and *uses* a concept.
- **`within`** names the one thing a doc is part of: the [area](area.md) a
  feature is in, or the [feature](feature.md) a capability is in. It's
  optional, and names one.
- **`stability`** is a capability's
  [stability level](stability-level.md), and only capabilities have one.
- **`solves`** lists the [problems](problem.md) a feature solves, and so
  the personas it serves, each with `how` it solves it and the capabilities
  the answer relies on, `through`, when it's not all of them, as
  [what it solves](feature.md#what-it-solves) says.
- **`felt-by`** lists the [personas](persona.md) who have a problem, and
  **`for`** those an initiative's work is for.
- **`source`** says where a [rule](rule.md) comes from, when that's outside,
  and **`references`** the documents or clauses it's in, each a `name` and an
  optional `url`.
- **`included-in`** lists the [initiatives](initiative.md) a capability is
  part of.
- **`follows`** lists the [rules](rule.md) a doc keeps to: product rules for a
  capability, or for an [area](area.md#rules-every-feature-keeps-to) whose
  every feature keeps to them, and technical ones for a mechanism or
  component.
- **`uses`** lists the [concepts](concept.md) a capability or rule uses, and
  the [entries](entry.md) a capability does.
- **`within`** on a component names the one bigger component it's part of,
  and **`is`** the [archetype](archetype.md) it is. On an
  [entry](entry.md), `within` names the one bigger entry it's part of, and
  `is` the concept it is.
- **`serves`** lists the capabilities a [component](component.md) serves:
  those that rely on it.
- **No doc names its code**: [mechanisms](mechanism.md) and components are
  found in the code by their [annotations](annotation.md), and a capability
  through the mechanisms that apply to it and the components that list it.
- **`applies`** says what a [mechanism](mechanism.md) applies to.
- **`meets`** lists the outcomes of [the stability rubric](rubric.md) a
  mechanism or component meets.
- **`kind`** says whether a [gap](gap.md), [tradeoff](tradeoff.md) or
  [open decision](open-decision.md) is `product` or `technical`, and **`on`**
  lists the docs it's on, of the types its kind allows. The docs it's on
  never list it.
- **`affects`** lists the claims a gap, tradeoff or decision is an
  exception to, as [affects](gap.md#affects) describes.
- **`impact`**, **`likelihood`** and **`reach`** say what's at stake in a gap
  or a rated decision, **`benefit`** and **`drawback`** what a tradeoff weighs,
  and **`question`** what a decision asks.
- **`kind`** on a [rule](rule.md) says what it's on: `product`, what the
  software does, or `technical`, how it's built, as
  [product or technical](rule.md#product-or-technical) says.
- **`confused-with`** lists what a [concept](concept.md) is easily mistaken
  for.
- **`role`**, **`title`** and **`image`** describe a [persona](persona.md).

## One thing, one doc

Each thing is written once, as one kind of doc. A
[gap](gap.md), a [tradeoff](tradeoff.md) and an
[open decision](open-decision.md) are three answers to one question about
what the software does, so one thing is never two of them. To tell which,
say once what the software would do, such as "an organization's data is
deleted after a set time", then ask whether it should, and whether it does:

| Should it? | Does it? | It's |
| --- | --- | --- |
| **Not sure**, whether or how | Either | An open decision |
| **Yes**: a capability says so, a rule it follows does, or its level expects it | No | A gap |
| **No, by choice**: doing it would be better in some way, and we gave that up for something we value more | No | A tradeoff |
| Yes | Yes | Nothing to write down: it's what a capability does, or a [rule](rule.md) where doing otherwise would be a bug |

- **Ask it of the thing as a whole**, never of its parts, such as a
  question and its consequence. "Data is kept forever" and "how long data
  is kept" are one thing. If forever could still be the answer, it's a
  decision alone. If a rule or a law rules forever out, it's a gap alone.
- **How to close a gap belongs to the gap.** Once it's settled that the
  software should and it doesn't, every answer closes the same gap, so what's
  still unsure about how goes in the gap's body. A decision about how is for
  something the software already does, which people rely on now, or for a
  draft capability, which claims nothing yet.
- **A tradeoff names both halves**: what was given up is its `drawback`, and
  what was gained its `benefit`, such as building it sooner, costing less to
  run, staying simple, running faster, holding up better, or giving people
  more. Where nothing is given up, the other way would only be different, so
  it isn't a tradeoff: it's what a capability does, or a reason in a
  [component's](component.md) or [mechanism's](mechanism.md) body.
- **What it should do is written once too.** A
  [rule](rule.md) says what must hold, and a gap affects it
  where the software doesn't hold to it yet. That's two things, what's
  intended and where it falls short, linked rather than said twice.
- **A bug usually isn't a gap**: see [what isn't a gap](gap.md#what-isnt-a-gap).
- **One side, too.** A shortfall with a visible effect and a technical cause
  is one doc, never a product one and a technical one: see
  [product or technical](gap.md#product-or-technical).

A gap, a tradeoff or a decision has no state: it's open while its file
exists, and it's gone once it's deleted. When the answer changes, the one
that no longer fits is deleted, and what it became is written, in the same
change:

| What happened | Delete | Write |
| --- | --- | --- |
| A decision is answered | The decision | What the answer became: a gap, a tradeoff, a rule, a capability, or nothing |
| A gap is accepted | The gap, with its annotations | A tradeoff, annotated where the gap was |
| A gap is closed | The gap, with its annotations | Nothing: the code is the record |
| A tradeoff is reversed | The tradeoff, with its annotations | A gap, or a rule where the other way has become a bug |
| A tradeoff is questioned | The tradeoff, with its annotations | A decision, whose body says what the choice is now |

So a decision never affects a gap or a tradeoff: its `affects` names only
the outcomes it leaves open.
