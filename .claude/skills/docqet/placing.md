# Placing a doc

Before writing anything, work out which space it's in, then which type.
Most mistakes in Docqet docs are something written in the wrong space: a
problem that names the software, or a capability that names the code.

## Two spaces

| Space              | Docs                                                                            | Say                                                    | In whose words                |
| ------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------- |
| **Problem space**  | **Problem docs**: personas, problems and constraints                            | **Why**: the pain, who has it, what any solution must keep to | The persona's, or the world's |
| **Solution space** | **Product docs**: areas, features, capabilities, rules, concepts and initiatives | **What** the software does, seen from outside          | The business's                |
|                    | **Technical docs**: mechanisms, components and archetypes                       | **How** it's built, seen from inside                   | The code's                    |

- **Problem docs never name the software.** They'd still be true if it
  didn't exist, so they stay true whatever solves them.
- **Product docs never name the implementation.** They'd be the same if the
  software were rebuilt any other way, so a rewrite doesn't make them wrong.
- **Product and technical docs differ by what can be seen, not by detail.**
  "A room is never booked twice for one night" is detailed, and still
  product: anyone using the software can see it hold. "Each release replaces
  the running one only once it's healthy" is broad, and still technical:
  nobody using it can tell.
- **Links only point toward why**: technical docs link to capabilities,
  features to the problems they solve, and whatever keeps to a constraint
  to the constraint it follows or respects, never the other way. See [links](docs.md#links).
- **The spaces say what a doc describes, not who decides it.** Engineers
  write problems, and product people write capabilities.

## Four questions

Ask them in order, about whatever you're about to write:

1. **Problem or capability?** Would it still be true if the software didn't
   exist? Then it's a problem.
2. **Constraint or rule?** Could whoever decides the product's rules change
   it just by deciding to? Then it's a rule, a business rule. If not, it's a
   constraint, and capabilities follow it as they would a rule. Something
   the software would be better without, such as a technical limit, is
   neither: it's a tradeoff or a gap.
3. **Capability or technical?** Could it be built a completely different way
   and still be the same? Then it's product: a capability, a rule or a
   concept. Otherwise it's a mechanism or a component, or nothing, since most
   code needs no doc.
4. **Feature or capability?** Would someone using it name it as a part of the
   product they come to? Then it's a feature, named with a noun, such as
   Reservations. One result, with a level, is a capability, named with a verb
   phrase for what's done there, such as Book a room. If the best name you
   can find is a noun for a result, such as "Room booking", turn it into the
   verb phrase; if it's only a verb with no result, it's a step of another
   capability.

## Said once

What must hold, what's chosen, what's missing and what's unsettled are each
written once, as one kind of doc. One thing is never two docs.

**What must hold** is a rule, or a constraint when it comes from outside:
something nobody deciding the product's rules can change by deciding to,
such as a law. If the software did otherwise, it would be a bug, in the
business's words, whatever it looks like and however it's built.

**What's missing, chosen or unsettled** is a gap, a tradeoff or a decision,
and they're three answers to one question. Say once what the software would
do, such as "an organization's data is deleted after a set time", then ask
whether it should, and whether it does:

| Should it? | Does it? | It's |
| --- | --- | --- |
| **Not sure**, whether or how | Either | An open decision |
| **Yes**: a capability says so, a rule or constraint it follows does, or its level expects it | No | A gap |
| **No, by choice**: doing it would be better in some way, and we gave that up for something we value more | No | A tradeoff |
| Yes | Yes | Nothing to write down: it's what a capability does, in its description or body, or how something is built, in a mechanism's or component's body |

- **Ask it of the thing as a whole**, never of its parts, such as a
  question and its consequence. "Data is kept forever" and "how long data
  is kept" are one thing. If forever could still be the answer, it's a
  decision alone. If a rule or a law rules forever out, it's a gap alone.
- **How to close a gap belongs to the gap.** Once it's settled that the
  software should and it doesn't, every answer closes the same gap, so
  what's still unsure about how goes in the gap's body. A decision about how
  is for something the software already does, or for a draft capability.
- **A tradeoff names both halves**: what was given up, its drawback, and
  what was gained, its benefit, such as building it sooner, costing less to
  run, staying simple, running faster, holding up better, or giving people
  more. When nothing is given up, the other way would only be different, so
  it isn't a tradeoff: most choices made while building, such as how a page
  is laid out, are like this. Say why in the component's body, if the code
  doesn't show it.
- **A bug usually isn't a gap.** When the software is meant to do something
  and simply doesn't, fixing the code closes it, so it belongs in the issue
  tracker. It's a gap only when it won't be fixed soon and changes what
  people can rely on.
- **One side, too.** A shortfall with a visible effect and a technical cause
  is one doc, never a product one and a technical one: see
  [product or technical](gaps-and-decisions.md#product-or-technical).
- **Only what's worth writing down.** Whichever of the three it is, it's
  written only when it passes
  [what's worth writing down](gaps-and-decisions.md#whats-worth-writing-down).

None of them has a state: each is open while its file exists. When the
answer changes, delete the one that no longer fits and write what it became,
in the same change:

| What happened | Delete | Write |
| --- | --- | --- |
| A decision is answered | The decision | What the answer became, or nothing |
| A gap is accepted | The gap and its `docqet:gap` annotations | A tradeoff, with `docqet:tradeoff` where they were |
| A gap turns out to be unsettled | The gap and its annotations | A decision |
| A tradeoff is reversed | The tradeoff and its `docqet:tradeoff` annotations | A gap, or a rule where the other way has become a bug |
| A tradeoff is questioned | The tradeoff and its annotations | A decision, whose body says what the choice is now |

Before writing one, `docqet list` the others on the same docs, such as
`docqet list tradeoffs --on capability:<id>`, and `docqet show` the rules
its capabilities follow: if one already says it, change that one instead.
Docs of different kinds link rather than repeat: a rule respects a
constraint only by promising something more specific, a gap affects a rule
or constraint a capability doesn't hold to yet, and a decision affects an
outcome it leaves open. A decision never affects a gap or a tradeoff:
`docqet check` reports it.

## Feature, capability or neither

| What it is                                                        | Write                                                                   |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| A pain nothing in the software answers yet                        | A problem, then whatever below answers it                               |
| A part of the software it didn't have at all                      | A feature, with the capabilities that start it                          |
| A new result in a part the software already has                   | A capability of that feature, a draft until it's started                |
| Another way to reach a result a capability already produces       | Nothing new: it's part of that capability                               |
| Making a capability better at what it does                        | A change to that capability, often closing one of its gaps              |
| Only how something is built                                       | Nothing in product docs; maybe a mechanism's or component's gap         |

Some things are never features or capabilities:

- **A step or action**, such as picking dates, is part of a capability,
  unless it produces a result of value by itself.
- **A screen, page, endpoint, command or service** is how a capability is
  delivered, not what it is. Delivery isn't a capability: the same result
  through an app as well as the web is the same capability.
- **A problem** is why a capability exists.
- **A rule** is a promise capabilities keep while they do their job, a
  formula among them.
- **A quality**, such as being fast, accessible or secure, is how well
  capabilities do their job. Where one falls short, it's a gap on the
  capability.

## Words that don't belong

- **In problems, constraints and personas**: the software's name, its
  screens, features or capabilities, and anything it does. A problem that
  reads as "can't" or "no way to" followed by something the software would do
  is a capability with "can't" in front.
- **In areas, features, capabilities, rules and concepts, and product gaps,
  tradeoffs and decisions**: screens, pages,
  buttons, forms, fields, endpoints, APIs, commands, services, databases,
  tables, columns, queues, jobs, functions, classes, files, languages,
  frameworks, libraries and vendors. Say what people get, in the business's
  words, the way they'd say it. The one exception is a surface the people
  served choose between and would name themselves, such as the command
  line, the API or the web app of a tool for engineers: "travel agents can't
  cancel through the API" is product. What's inside a surface, its
  endpoints, flags, pages, buttons and tables, never is.
- **In a product gap about how something is shown**: the screen. Write the
  effect on the people using it, such as "clerks hunt for today's arrivals
  every morning", and leave the layout to the component.
- **In mechanisms and components**: nothing is out of bounds. Use the code's
  own names, so whoever opens the code recognizes them.

## Rewrites

| Type       | Wrong                                                                  | Why                                     | Right                                                                                                  |
| ---------- | ---------------------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Problem    | Clerks can't see room availability in the booking screen               | Names the software and its screen       | I can promise a room for a night it's already taken, and find out when the second guest arrives       |
| Problem    | No online booking                                                      | A capability with "no" in front         | Guests who call after hours book with another hotel                                                    |
| Capability | The bookings API creates a reservation row                             | Names an endpoint and a table           | Clerks book a free room for a guest's stay                                                             |
| Capability | Booking form with a date picker                                        | A screen and a step                     | Clerks book a free room for a guest's stay, and the date picking is part of it                         |
| Rule       | A unique index on room and night stops duplicate rows                  | How it's enforced, not what's promised  | A room is never booked twice for one night (the index is a `docqet:implements` on it)                  |
| Rule       | A booking holds only one room                                          | Doing otherwise would be a better product, not a bug | A product tradeoff on room booking: one room per booking, and families make two bookings     |
| Rule       | The calendar shows today's arrivals first                              | How one capability's screen goes about it | Nothing of its own: the capability's body says clerks see today's arrivals first, if it matters   |
| Rule       | Prevent double bookings                                                | An instruction to the software, not a claim | A room can't be double-booked (invariant)                                                          |
| Rule       | Guests under 16 are children                                           | What a word means                       | A concept, child, which rules such as "children pay no city tax" use                                  |
| Capability | Calculate tax                                                          | A step, and a formula that holds in several capabilities | Clerks bill a guest for their stay, following the city-tax rules (formulas)                 |
| Tradeoff   | The booking form has one room field                                    | A product tradeoff that names a screen  | A booking holds one room, not several                                                                  |
| Tradeoff   | The room list opens in a side panel so the calendar stays visible      | Nothing given up: it's a design reason  | A sentence in the component's body, if the code doesn't show why                                       |
| Feature    | The bookings service                                                   | How it's delivered                      | Reservations: taking bookings and handling changes to them, before the guest arrives                  |
| Constraint | Invoices use a Postgres sequence                                       | A choice the team made                  | The tax office requires invoices numbered in one sequence, with none missing or used twice            |
| Capability | Fast search                                                            | A quality, not a result                 | A gap on the capability where it falls short, such as search taking too long for a full hotel         |
| Gap        | The confirmation shows yesterday's date; the fix is one line           | A bug, fixed by fixing the code         | Nothing in Docqet: fix it, or put it in the issue tracker                                              |
| Gap        | Group bookings are behind a flag (on a Prototype)                      | Only what its level already says        | Nothing: Prototype and Alpha may be flagged, unfinished and changing                                   |
| Gap        | Reservations has no waitlist (on the feature)                          | A whole result not started              | A draft capability in Reservations                                                                     |
| Gap        | The arrivals list is two clicks from the home page (technical, on the web app) | Seen by people, named by its screen | A product gap on the capability: clerks hunt for today's arrivals every morning                    |
| Gap        | Search is slow because availability scans every booking (product)     | Mixes the effect and its cause          | Two: a product gap, finding a free room takes too long on a full night, and a technical gap on the component for the scan, saying what it causes |
| Gap        | Card payments and refunds can't be split across two cards (one gap each) | One shortfall written twice          | One gap `on` both capabilities                                                                         |
| Decision   | Which approach?                                                        | Needs the asker's context               | When some of a group's rooms are cancelled, are the rest still held at the group's rate?              |
| Decision   | Should the 48-hour cancellation rule be enforced? (a rule exists)      | The rule is decided, so this is a gap   | A gap on the capabilities that don't hold the rule yet, affecting it                                   |
| Decision   | Who may see other hotels' guests? (unrated, since it's a Prototype)    | Its level never lowers its ratings      | The same question, rated as if people relied on it: its level already shows in maturity                |
