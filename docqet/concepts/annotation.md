---
docqet: concept
id: annotation
name: Annotation
description: >-
  A comment in the repository, the same in any language or framework, that says
  what a place is about.
confused-with:
  - concept: "concept:evidence"
    summary: >-
      what the indexer works out from annotations, for each rule, capability, mechanism and component.
---

An annotation ties code, tests or config to a rule, capability,
mechanism or component as [evidence](evidence.md), or marks where a [gap](gap.md) or
[tradeoff](tradeoff.md) shows.

## The format

An annotation is written in a comment, in whatever comment syntax the file
uses:

```text
docqet:<verb> <reference> [<reference> ...] [scope:<reference> ...]
```

```ts
// docqet:verifies rule:minimum-stay
it("rejects a stay that ends the day it starts", () => {
```

```gherkin
  # docqet:verifies rule:no-double-booking
  Rule: A room can't be double-booked
```

- **Each reference is written as everywhere else**, as
  [References](doc.md#references) describes: `<type>:<id>`, such as
  `rule:minimum-stay` or `gap:clashes-logged-as-unknown`.
- **A rule or concept is named by its ID alone**, as in a doc, since its ID
  is one across the product.
- **One annotation can name several things**, of any of the types its verb
  takes: `docqet:implements capability:room-booking component:bookings`.
- **Several annotations can stack** on one place, one per line.
- **What closes a comment or a sentence can be right against it**, such as
  `*/` or a comma: it isn't part of the reference. One with a quote or a
  backtick right against it isn't read, since it's only being quoted.
- **Annotations go anywhere but a Docqet doc.** Code, tests, migrations,
  workflows and config can all have them. A doc says what it links to in its
  frontmatter instead.

A database constraint, with two stacked annotations, one marking the tradeoff
behind it:

```sql
  -- docqet:implements rule:no-double-booking component:bookings
  -- docqet:tradeoff tradeoff:constraint-not-lock
  EXCLUDE USING gist (room_id WITH =, nights WITH &&) WHERE (status <> 'cancelled')
```

## Scope

A rule's evidence is about everything that follows it. Often that's right:
one constraint keeps a room from being double-booked, whichever capability
books it. Where each follower has code of its own, it's wrong: a test of one
game says nothing of another. `scope:` says what a place is evidence for:

```ts
// docqet:verifies rule:sound-never-plays-alone scope:feature:memory-match
it("shows a cue with every sound", () => {
```

- **It's optional.** With none, the place counts for everything that follows
  the rule.
- **It names an [area](area.md), a [feature](feature.md) or a
  [capability](capability.md)**, as a reference: `scope:feature:memory-match`.
  An area covers its features, and a feature its capabilities.
- **Repeat it for several**, of any of the three types, and the place counts
  for each: `scope:feature:memory-match scope:feature:word-race`.
- **It narrows only the rules beside it.** A capability, mechanism or
  component on the same line is named exactly already.
- **It's for the whole line.** Where two rules hold for different things, give
  each a line of its own, stacked.
- **It has to be remembered.** One left off counts everywhere the rule is
  followed, as [the tradeoff](../tradeoffs/unscoped-evidence-counts-everywhere.md)
  says.

It has nothing to do with the scope a reader chooses, which narrows the docs
they see. This one is written in the code, and says what evidence is about.

## Verbs

| Verb | Says | Names |
| --- | --- | --- |
| `verifies` | This place checks that the rule holds, the capability works, or the mechanism or component does what it says | `rule`, `capability`, `mechanism`, `component` |
| `implements` | This place makes it so | `rule`, `capability`, `mechanism`, `component` |
| `gap` | A known gap shows here: tracked technical debt, in place of a bare TODO | `gap` |
| `tradeoff` | This is deliberate, though it may look wrong, so nobody "fixes" it | `tradeoff` |

`verifies` and `implements` give evidence. Docqet doesn't care what a place
is, whether
[a unit test](../../examples/hotel-bookings/src/booking/stay.test.ts),
[a Gherkin `Rule:`](../../examples/hotel-bookings/features/booking.feature),
[a function](../../examples/hotel-bookings/src/booking/availability.ts),
[a database constraint](../../examples/hotel-bookings/db/migrations/001_bookings.sql)
or
[a deploy job](../../examples/hotel-bookings/.github/workflows/deploy.yml),
or what language it's in.

`gap` and `tradeoff` show where a gap or tradeoff can be seen in the code.
A gap or tradeoff with none is fine. Nothing annotates an
[open decision](open-decision.md): it's a question nobody has answered, so
there's nothing in the code for it yet. Code that implements a
capability and a component, where a known gap shows:

```ts
// docqet:implements capability:room-booking component:bookings
// docqet:gap gap:clashes-logged-as-unknown
export async function saveBooking(db: Pool, booking: Booking): Promise<void> {
```

## What an annotation is on

**An annotation is on the first line below it** that isn't blank or another
annotation. Put it directly above the function, test, constraint or step it's
about. Nobody writes a line number down.

**What it's on runs to the end of that line's block**, worked out from
indentation alone, so it's the same in any language: the lines below it
indented further, and a line back at its indentation that only closes it,
such as `}`, `)` or `end`. A closing line that opens again, such as
`} else {`, carries on, and so do attributes and decorators, such as `@Test`,
over what they're on. A function, a test, a Gherkin `Rule:` or a YAML job is
its whole body. A statement, such as a database constraint, is one line.
Blocks that aren't indented, such as SQL clauses written flush left, come
out as their first line: see
[the tradeoff](../tradeoffs/block-end-by-indentation.md).

**One at the top of a file stands for the whole file.** Where only part of a
file is about something, such as one function in a file that's mostly about
something else, only that part is annotated.

## Mechanisms and components

**A mechanism's or component's `implements` places are where it is in the
code.** Its doc lists no paths. Annotate its entry points, where someone
changing it should start reading, and whatever else is part of it, such as
[`assertRoomFree`](../../examples/hotel-bookings/src/booking/availability.ts)
and `saveBooking` for bookings, or a migration or a workflow. A deploy
workflow, as evidence for a mechanism:

```yaml
  # docqet:implements mechanism:deployment
  deploy:
```

## What the indexer records

**The indexer doesn't parse anything.** It looks for the four verbs, after
`docqet:`, in every file in the project's folder that isn't a Docqet doc or
left out by its [`.docqetignore`](project.md), in whatever comment syntax the
file uses. A folder inside it with a `docqet.yaml` of its own is another
project, with annotations of its own.

For each one, it records the file, from the project's folder, `line`, the
first line of what it's on, and `end`, the last line of its block, every time
it runs. **It never records what's written there**, so no code leaves the
repository: a [state](state.md), and the server that keeps it, hold where
code is, never the code, as
[A client's code stays in its own repository](../rules/client-code-stays-with-the-client.md)
requires. They're a rule's, capability's, mechanism's or component's evidence
in state, as [Evidence](evidence.md#how-its-written) shows, and a gap's or
tradeoff's `places`, in the same shape. A rule's place also has the `scope` it
was given, if any.

**Readers read the code from the repository** when they show it: the UI reads
it straight from the repository's host, in the browser, through the `source`
templates in [`docqet.yaml`](project.md#where-its-files-can-be-read). Where
nothing can be read, they show the file and lines alone, with a link to them
when there's a `view` template.

## Findings

Annotations are claims, and the indexer can only check some of what they
claim:

- **One naming something that doesn't exist** is `unknown-id`, such as a gap
  left behind after it closed, or an ID that's since changed.
- **One naming a rule or concept with `@<domain>` after its ID**, as
  annotations once did, is `invalid-annotation`: the ID alone names it.
- **A `scope:` with no rule beside it**, or naming anything but an area,
  feature or capability, is `invalid-annotation`: there's nothing for it to
  narrow. One naming a doc that doesn't exist is `unknown-id`, or
  `defined-elsewhere` in a product, like any other reference.
- **One naming a gap or tradeoff by its doc and a key**, such as
  `docqet:gap component:bookings#clashes-logged-as-unknown`, as annotations
  did before gaps and tradeoffs were docs of their own, is
  `invalid-annotation`. It's still read as `gap:clashes-logged-as-unknown`,
  so old commits keep their places.

It can't catch a missing annotation, or one left on code that's no longer
about what it names. Keeping them true is up to whoever changes the code.
