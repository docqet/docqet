---
docqet: capability
id: choose-what-the-map-shows
name: Choose what the map shows
description: >-
  Everyone picks which kinds of doc the map shows, and for each one the
  relationship it draws lines for, or picks a common question and has the
  map set both to answer it.
stability: prototype
within: feature:map
used-by: [persona:product-owner, persona:product-engineer, persona:engineer, persona:support, persona:newcomer]
uses:
  - concept:persona
  - concept:problem
  - concept:constraint
  - concept:initiative
  - concept:area
  - concept:project
  - concept:feature
  - concept:capability
  - concept:rule
  - concept:concept
  - concept:component
  - concept:mechanism
  - concept:link
---

Any kind can be shown: personas, problems, constraints, initiatives,
features, capabilities, rules, concepts, components and mechanisms.
Capabilities sit in their features, so being within one is shown by where
it sits, never by a line: as rows on each feature, or as things of their
own inside it. Each thing shows once, so the concepts a feature's
capabilities use are listed on it only while concepts aren't shown as
things of their own. Each other kind is a row of its own, the problem
space above the product and the technical layer below it.

Features and capabilities are grouped by area, by the project that defines
them, by the initiative they're part of, or not at all. What several
projects define, or what's part of several initiatives or none, has a region
of its own, so nothing is in two regions at once, and what something relates
to many of, such as the personas who use it, is shown by its relationships
instead. By project is offered only while several projects are showing,
and by initiative only while there are any. A feature is part of the
initiatives its capabilities are. A component
with parts holds them, and those with parts of their own hold theirs.

Each kind lists its relationships as they read from its side, such as a
persona's problems they have, or the capabilities they use, and
draws lines for the one picked. What has none of it, such as a problem
nothing solves, stands out, so what's missing shows without looking at each
thing in turn. What a mechanism applies to isn't one of them: it's every
capability.

The questions it answers ready-made are:

- How does it all fit together? What it shows with nothing picked.
- Who has which problems?
- Which features solve which problems?
- What does each persona use?
- What constrains us?
- Which rules does each capability follow?
- What words does the domain use?
- What's in each initiative?
- How is it built?

What it shows is part of its address, so a question can be shared.
Changing it keeps the map where the reader left it.
