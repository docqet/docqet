# Technical docs

Written in the code's words, for the engineer or agent about to change it.
They hold only what the code can't say, and most code has no doc. Whether
something needs one, and which, is `docqet guide technical-docs`, then
`docqet guide <type> --choosing`. How to write each field and the body is
`docqet guide <type> --writing`. Neither type has a level, and neither lists
paths: the code points at the doc with `docqet:implements`.

## Mechanism: `docqet: mechanism`

How something works across the whole project, such as deployment or
authentication. It applies to every capability the project serves, so it
lists none.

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

Keep the set small: a handful per product.

A mechanism's or component's body is where the how goes that product docs
never say: how a capability is shown or built, and why.
`docqet guide mechanism --writing` and `docqet guide component --writing` say
what goes in it, and when a choice is a tradeoff rather than a reason in
the body.
