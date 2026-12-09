---
docqet: concept
id: problem
name: Problem
description: >-
  A pain point one or more personas share, said in their words without naming
  the software: why the software exists. Features say which problems they
  solve, and how.
confused-with:
  - concept: "concept:feature"
    summary: >-
      a part of the software, which answers problems, or part of one. A problem would still be true if the software didn't exist.
  - concept: "concept:gap"
    summary: >-
      something a capability doesn't do yet. A gap is in the software; a problem is in the world.
  - concept: "concept:finding"
    summary: >-
      a mistake in the docs.
---

Rooms given to two guests: a problem the front desk clerk has. "I take
bookings at the desk and on the phone, interrupted all the time, and I can
promise a room for a night it's already taken." Reservations and Front desk
are features that solve it: one through booking a room, the other through
checking a guest in.

- **It never names the software**, its screens or its capabilities. Ask
  whether it would still be true if the software didn't exist. "Can't book a
  room online" fails: it's a capability with "can't" in front. "Guests are
  turned away when rooms are free" passes.
- **Its name is a headline, and its description says the situation.** The
  name is what goes wrong, in a few words. The description is what goes wrong
  today, and when, as the people who have it would say it.
- **Personas share it only when it's the same pain.** Two personas who hit
  something in different situations have two problems. One problem, named by
  both, is the same situation for each.
- **[Features](feature.md) say which problems they solve**, with `solves`,
  each with how, and the [capabilities](capability.md) the answer relies on
  when it's not all of them. A problem lists none of them: the features and
  capabilities solving it are worked out, drafts among them when an answer
  waits on one. One problem often needs several features, and one feature
  can solve several problems.
- **The features solving it, and the capabilities they rely on, serve the
  [personas](persona.md) who have it.** Nobody lists their personas.
- **A problem nothing solves is a problem the software doesn't answer yet.**
  It's shown, so the work it's waiting on can be weighed.
- **An [open decision](open-decision.md) can be on it**, such as what the
  pain really costs, or who has it. A [gap](gap.md) or a
  [tradeoff](tradeoff.md) can't: a gap is in the software, so it goes on a
  capability that solves the problem, and nothing in a problem is chosen.
- **It's one across the product.** People's problems don't follow the parts
  of the business, so a problem is written once, not per area, and projects
  that solve the same problem share its ID. A problem names personas the project defines.
- **It has no stability level.** It has a
  [readiness](readiness.md): how ready people can
  rely on the capabilities that solve it being, with its steps.

Problems and personas are the problem space, why the software exists, and
everything else is the solution space, as
[problem space and solution space](../areas/intent-as-code.md#problem-space-and-solution-space)
sets out. Links only point toward why: a feature links to its problems, and
a problem never links to the solution.

## How it's written

A problem is a doc whose `docqet` is `problem`. Its frontmatter, in order, is `docqet`, `id`, `name`, `description`,
`felt-by` (required) and `subject-to`:

- **`name`** is the problem as a headline: two to five words or not much
  more that say what goes wrong, with words such as "is", "are" and "the"
  left out wherever it still reads: `Rooms given to two guests`. It's what
  lists, the map and a feature's `solves` show, so the description carries
  the detail.
- **`description`** is the situation, in the words of the people who have it.
- **`felt-by`** names the personas who have it, at least one.
- **`subject-to`**, optional, names the [constraints](constraint.md) any way
  of solving it must keep to, such as a law that bounds it. It can be
  written before anything solves it. The problem shows each of them, with
  what solving it keeps to each, and one that nothing solving it keeps to as
  unaddressed.

Its name says what goes wrong in as few words as it can, and leaves the rest
to its description:

| Not                                                                   | But                       | Because                                             |
| --------------------------------------------------------------------- | ------------------------- | --------------------------------------------------- |
| A guest's room is given away, found out when the second guest arrives | Rooms given to two guests | When and how it bites is the description            |
| Rooms are given to two guests                                         | Rooms given to two guests | A headline leaves out the words it can do without   |
| Nobody can see which rooms are free                                   | Rooms given to two guests | Say what goes wrong, not the ability that's missing |
| Double booking                                                        | Rooms given to two guests | A topic isn't a pain: say what happens              |
| Clerks can't check availability in the calendar                       | Rooms given to two guests | It names the software                               |

Its body, which can be left out, is anything more about the pain, such as
what it costs them or the business, when it happens, how often, and what
people do about it today.
[`room-given-to-two-guests.md`](../../examples/hotel-bookings/docqet/problems/room-given-to-two-guests.md):

```markdown
---
docqet: problem
id: room-given-to-two-guests
name: Rooms given to two guests
description: >-
  To tell a guest whether a room is free I have to check every night of their
  stay, and I can promise a room for a night it's already taken.
felt-by: [persona:front-desk-clerk]
---

I take bookings at the desk and on the phone, interrupted all the time. I find
out when the second guest is standing in front of me.

Telling a guest at the desk that their room was given away: the worst
conversation the front desk has.
```

A feature links it in its `solves`, with `problem: problem:room-given-to-two-guests`.
