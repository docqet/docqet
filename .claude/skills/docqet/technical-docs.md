# Technical docs

Written in the code's words, for the engineer or agent about to change it.
They hold only what the code can't say. Leave out what a competent reader
learns from the code in a few minutes, such as lists of endpoints, tables or
functions. Most code has no doc. Neither type has a level, and
neither lists paths: the code points at the doc with `docqet:implements`.

## Mechanism: `docqet: mechanism`

How something works across the whole project, such as deployment or
authentication. It describes how something works, not a convention to follow.
It applies to every capability the project serves, so it lists none.

```yaml
---
docqet: mechanism
id: deployment
name: Deployment
description: >-
  How a change gets from the main branch to the hotel's server, and back off
  it again.
applies: project     # or product: every capability any project in the product serves
respects: []         # constraints how it's built keeps to
meets:               # expected outcomes it meets for those capabilities
  - outcome:reliability/beta/undo-release
---
```

## Component: `docqet: component`

One area of the code, named as the code names it.

```yaml
---
docqet: component
id: bookings
name: Bookings
description: >-
  Where a room is held for a stay, and where no double-booking is enforced.
within: component:server   # optional: the one bigger component it's part of
is: archetype:service      # optional: the archetype it is; a part is its bigger component's unless it says
serves: [capability:room-booking, capability:group-bookings, capability:check-in]   # those relying on it
respects: [constraint:one-stay-a-room-a-night]   # optional: constraints it's built to keep to
meets: []
---
```

A component's `serves` is the only link from technical docs to the
product. Product docs never link to technical docs.

Components form a tree, so someone new can start from the few big parts that
run, such as a CLI, a server and a web app, and go down into what's inside
them: each is within one bigger component, or none. A big component shows the
gaps of its parts too. Something that cuts across many parts is a mechanism,
never a component within several.

A mechanism's or component's gaps, tradeoffs and decisions are technical, and
docs of their own that name it in `on`: see
[gaps-and-decisions.md](gaps-and-decisions.md). It never lists them.

## Archetype: `docqet: archetype`

A kind of component, such as a CLI, a service, a web app or a job, named by
the project. Docqet defines none. Each capability shows the archetypes of the
components serving it: what kinds of thing build it.

```yaml
---
docqet: archetype
id: service
name: Service
description: A program that runs on a server and answers requests over the network.
---
```

Its body, optional, says what being one means here, such as what's expected
of every one. Write one when a component first needs it, and keep the set
small: a handful per product.

The body of either is how it works, including what's correct but would
surprise whoever changes it. It's where the how goes that product docs never
say: how a capability is shown or built, and why, such as a page opening
what's clicked beside the rest rather than in place of it. A reason like that
gives nothing up, so it isn't a tradeoff. A choice that does give something
up is a technical tradeoff on the doc, which the body names rather than
saying again.
