# Gaps, tradeoffs and decisions

These are where intention and reality differ. Each is a doc of its own, in
its own file, such as `docqet/gaps/calendar-needs-a-mouse.md`, with a free
Markdown body like any doc. It names the docs it's about in `on`, and those
docs never list it: `docqet show` works out a doc's gaps, tradeoffs and
decisions from what names it. Closing a gap, reversing a tradeoff or
answering a decision deletes one file, and its links go with it. To help a
person choose what becomes of one, follow the
[`docqet-resolve` skill](../docqet-resolve/SKILL.md).

Whether something is a gap, a tradeoff, a decision, or a rule or constraint
instead, is decided once, by the steps in
[placing.md](placing.md#said-once). This file says when each is worth
writing, and how to write it.

Their fields, in order:

| `docqet`   | Frontmatter                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------- |
| `gap`      | `docqet`, `id`, `name`, `kind`, `on`, `affects`, `impact`, `likelihood`, `reach`, `description`     |
| `tradeoff` | `docqet`, `id`, `name`, `kind`, `on`, `affects`, `description`, `benefit`, `drawback`               |
| `decision` | `docqet`, `id`, `name`, `kind`, `on`, `affects`, `impact`, `likelihood`, `reach`, `question`        |

`affects` is optional for all three, and so is a tradeoff's `benefit`, though
you always write one. A decision's ratings are all three or none. The rest
are required.

## What's worth writing down

Software always falls short somewhere. Docqet lists the shortfalls, choices
and questions that someone relying on the software, changing it or deciding
about it should know of, so they see them in time. It isn't a log of every
defect: a short list of real ones is worth more than a complete one. Risk
orders what's written, and never decides whether to write it, so a gap
whose risk is acceptable is still written when someone would assume
otherwise.

**Write a gap** only when all four hold:

1. **Someone would assume otherwise.** A person relying on what it's on,
   changing its code, or deciding about it would reasonably expect it to
   work. What nobody would expect isn't worth writing down.
2. **Closing it takes work nobody has done**: building, designing, deciding
   or testing. A bug you'd simply fix, or what its level already says,
   isn't a gap: see [Gaps](#gaps).
3. **It bites as things stand**: for the people and uses the personas,
   problems and constraints describe, never for ones the software might
   have one day, such as many more people, a public audience, or a duty
   nobody has declared. When that day comes, it's a gap then.
4. **It's in your work.** A gap you leave in what you built or changed is
   yours to write. One you only noticed elsewhere goes in your report as a
   candidate, and the person decides.

Never a gap: a preference for how the code could be better, a hypothetical,
an outcome only a higher level expects, which promoting shows as unmet, or a
second gap for a limit one already says, which is widened instead. Work on a
gap that leaves part of it open narrows its description: what's left is the
same gap, never new ones.

**Write a decision** when a question about intention came up in your work,
you went on with the simplest answer, and another answer would change what
people rely on. A question thought of while exploring, or whether it should
do something one day, isn't one.

**Write a tradeoff** when someone would otherwise "fix" what was chosen, or a
reader would reasonably ask why it isn't done the obvious way. A choice where
the other way would only be different isn't one.

**One thing is one doc**: one of the three, of one kind. Before writing one,
list the gaps, tradeoffs and decisions already on the same docs, such as
`docqet list gaps --on capability:<id>`: if one already says it, change that
one. A candidate you report goes through the same test, so it's never a
second doc for something already written.

## Product or technical

Every gap, tradeoff and decision says its `kind`, `product` or `technical`,
and `on` names docs of that kind only:

- **A product one** is written in the business's words, for the people the
  product serves. It's on product or problem docs, and says what people get
  or don't, never how the software is built or what its screens look like,
  since the docs it's on stay the same however they're built.
- **A technical one** is written in the code's words, for engineers. It's on
  mechanisms and components.

**What people see is product, however it's shown.** A gap anyone using the
software would notice is product, even when it's in how things are shown:
what they need is a step further than it should be, one thing is said in
two places, or a choice made in one view has to be made again in another.
Write it by its effect, "clerks hunt for today's arrivals every morning",
never by the screen, page or control.

The kind is declared, not worked out from `on`, so the audience is stated up
front, and `docqet check` can say what's wrong when `on` names the wrong side.
Mixing kinds in one `on` list is a finding.

**One thing is one doc, on the side where it's decided.** A shortfall with
a visible effect and a technical cause is never two docs, which would count
it twice and leave two to close:

- **People should get something and don't**: one product gap, written by
  its effect, with `docqet:gap` on the code that causes it. The annotation
  is its link to the code, so no technical gap goes beside it.
- **A choice about how it's built costs people something**: one technical
  tradeoff, or a technical gap if it's meant to change, whose description or
  drawback says in people's words what they see. It shows on every
  capability its component or mechanism serves.
- **Only someone working on the code would notice**: one technical gap or
  tradeoff.

## What each can be on

`on` lists one doc or more, so one shortfall in several capabilities is one
gap on all of them, not one gap each.

| Doc                          | Gap       | Tradeoff  | Decision  |
| ---------------------------- | --------- | --------- | --------- |
| Capability                   | product   | product   | product   |
| Feature                      | no        | product   | product   |
| Area                         | no        | product   | product   |
| Persona, problem, constraint | no        | no        | product   |
| Mechanism, component         | technical | technical | technical |
| Initiative                   | no        | no        | no        |
| Rule                         | no        | no        | no        |
| Concept, archetype           | no        | no        | no        |

Where it can't be, and what to write instead:

- **No gap on a feature.** A capability it lacks is a draft capability, so it
  can be seen, given a level and planned. A shortfall across several of its
  capabilities is one gap on those capabilities.
- **No gap on an area.** A limit across an area is a rule, or a tradeoff. A
  shortfall in several capabilities is one gap on all of them.
- **No gap or tradeoff on a persona, problem or constraint.** The problem
  space never names the software, and isn't chosen: it's the world the
  software answers to. A gap where something doesn't keep to a constraint yet
  `affects` the constraint. A question about what they need can be a decision
  on them.
- **Nothing on an initiative.** It's deleted when its work is done, and
  anything on it would go with it. Put it on the capabilities, features or
  areas the work is about. Order and timing are planning, which Docqet
  doesn't do.
- **Nothing on a rule.** A rule is decided once its doc exists. A capability
  that doesn't hold to it yet has a gap that `affects` the rule. A rule not
  settled yet is a decision on what it would apply to. A tradeoff can't be about a rule:
  not holding it can't be a choice.
- **Nothing on a concept or archetype.** Neither is built, so nothing falls
  short or is chosen in it. An unsettled meaning is a decision on what uses the word. A
  question about a kind of component goes on a mechanism, or on the
  components.

A gap's or rated decision's risk counts on every capability its `on` docs
cover: a capability itself, a feature's or area's capabilities, those a
mechanism applies to or a component serves, and, for a decision, a persona's,
problem's or constraint's capabilities.

## Gaps

A gap is something we intend to close. Docqet lists it so people know about
it. When and how it's closed is up to them, so a gap never says.

```yaml
---
docqet: gap
id: calendar-needs-a-mouse          # one across the product, like every doc ID
name: Calendar needs a mouse        # what falls short, in a few words
kind: product                       # product or technical
on: [capability:room-booking]       # the docs it's about, of its kind
affects: [outcome:usability/beta/everyone]  # optional: what it leaves unmet, see below
impact: blocking                    # see below: how bad it is for those it reaches
likelihood: possible                # see below: how likely it is to bite within a year
reach: few                          # see below: how many of the people served it would reach
description: >-
  The room calendar can't be used from the keyboard, so a clerk who can't use
  a mouse can't pick dates. None of the clerks needs to today.
---
```

Its reference is `gap:calendar-needs-a-mouse`. The same ID in another
project of the product is the same gap, written in both, so check what's
there before choosing one: `docqet list gaps` lists them, and
`--on <reference>` and `--kind product` or `technical` narrow it, as for
tradeoffs and decisions.

- **Put it where it would be noticed.** On the capabilities if people using
  them would notice, as a product gap. On the component or mechanism if only
  someone working on the code would, as a technical gap, which shows on every
  capability relying on it.
- **Most gaps affect nothing.** They're limits on what the capability does.
  A gap affects an outcome only when it's the reason the capability's level
  falls short of it, a rule only when the capability follows it and
  doesn't hold to it yet, or a constraint only when what it's on follows or
  respects it and doesn't keep to it yet. See [What `affects` says](#what-affects-says).
- **A rule written before it's built** is followed by its capabilities, with
  a gap on those that don't hold to it yet that affects it, since following a
  rule otherwise claims it holds.
- **Relying on another capability in the product isn't a gap**, however
  early it is: its own maturity already shows how far along it is. Relying
  on something less stable from outside the product, such as a third party's
  preview API or another team's service, is from Alpha a gap on the
  capability that affects `outcome:security/alpha/stable-dependencies`. At
  Prototype it isn't a gap: the level expects nothing of what it relies on.
- **A gap is never just what its own level already says.** Being behind a
  flag, opt-in, not yet in production, or still changing is what Prototype
  and Alpha mean, so don't write it as a gap. It's a gap only once the level
  says otherwise, such as a Beta capability still not available to the people
  it serves.
- **A bug usually isn't a gap.** When the software is meant to do something
  and simply doesn't, fixing the code closes it, so it goes in the issue
  tracker. A gap needs work nobody has done yet: building, deciding,
  designing or testing. Write a known bug as a gap only when it won't be fixed
  soon and changes what people can rely on.
- **Mark where it shows in the code** with `docqet:gap gap:<id>` when there's
  a clear place, instead of a bare TODO.
- **Closing a gap** deletes its file and its `docqet:gap` annotations, which
  `docqet show gap:<id>` lists.
- **A gap we decide never to close** becomes a tradeoff, with its drawback.
  That's a person's decision.

### Rating impact, likelihood and reach

Three ratings say what a gap could do, each by judgement about this
software's circumstances, as its docs declare them. Every gap has all three: none has a default, and
leaving one out is a finding `docqet check` reports. None needs to be exact: they make the judgement
visible, so a person can see it and correct it. Rate what the gap could do
itself, as if people relied on the capability: never lower because it's
early, or higher because it's GA. Its level already shows in maturity, and
nobody re-rates them when it's promoted.

**Rate only on what's declared.** A rating counts only conditions the docs
show, through the personas, problems and constraints and what the gap is on,
or that a person has said. That holds for every gap alike, whether it's
about security, the law, load or anything else: misuse is likely only if
someone who would misuse it can reach it, legal exposure counts only where a
constraint or a person says the duty applies, and load only at the use the
docs describe. A condition nobody has declared is a question to ask, never a
reason to rate higher. When a rating rests on an assumption, the description
says what it is, so a person can correct the assumption, not just the
rating.

**Impact** is how bad it is for those it reaches, if it bit. Never lower it
for being unlikely or reaching few: that's what the other two are for. Ask in
order, and stop at the first yes:

1. Could it leave something wrong that can't be fully put right, or that
   someone acts on without knowing, at a cost? Data lost or kept wrong, money
   moved wrongly, legal or financial exposure, someone able to do what they
   shouldn't. **`damaging`**
2. Could it stop someone from getting done what they rely on it for, by any
   route, until it's closed? **`blocking`**
3. Does it cost time, a step by hand, or a workaround, while the result still
   comes out right? **`inconvenient`**
4. Otherwise, **`negligible`**: nothing anyone relies on changes.

A wrong result someone notices and puts right is `inconvenient`. When torn
between two, pick the lower unless the higher one's test is plainly met.

**Likelihood** is how likely it is to bite within the next year. When torn,
pick the lower, and say in its description why it could be higher:

- `certain`: it's happening, or it definitely will within a year.
- `expected`: you'd bet on it happening within a year.
- `possible`: it could happen, but you wouldn't bet on it.
- `unlikely`: it would surprise you.

A gap that only bites in some conditions, such as untested code, says what
they are in its description, and its likelihood says how likely they are.

**Reach** is how many of the people the software serves it would reach, if it
bit: who its capabilities' personas stand for, and whoever runs it, builds on
it, or depends on what it produces. When torn, pick the lower, and say in
its description why it could be higher:

- `all`: everyone the software serves.
- `most`: most of them, the usual case.
- `some`: a real share of them, but not the usual case.
- `few`: a small group with a particular need or situation.

Read the personas before rating anything about who can use it: the same gap
can reach differently in different software. Reach is who it would really
reach, worked out the same way whatever the gap is about.

`docqet` orders gaps by risk, worked out from the three ratings alone, from
0 to 100: `acceptable` below 33, `tolerable` from 33 to 66, and
`unacceptable` from 67. The level of what it's on, and what it affects,
never change it. `docqet show` and `docqet list gaps --sort risk` show it. Rate each gap you
add, and say in your report how you rated it, so a person can correct it.

## Tradeoffs

A tradeoff is something chosen over an alternative and lived with. One
tradeoff is one choice.

Ask: **if the software did otherwise, would that be a bug, or better in
some way we gave up for something we value more?** Only better, given up by
choice, makes it a tradeoff: what was given up is its drawback, and what was
gained its benefit. A bug makes it a rule, or a constraint when it comes from outside,
and never also a tradeoff. When the other way would only be different, with
nothing given up, it isn't a tradeoff at all: it's what the capability does,
or a reason in its component's or mechanism's body.

```yaml
---
docqet: tradeoff
id: balance-worked-out-on-read
name: Balance summed on read, not stored   # what we chose, in a few words
kind: technical
on: [component:ledger]
affects: [outcome:efficiency/beta/bounded] # optional: outcomes it falls short of on purpose
description: >-
  A bill's balance is added up from its lines every time it's asked for, not
  stored on the bill.
benefit: >-
  The balance can never disagree with the lines, and there's nothing to keep
  in step when a line is added.
drawback: >-
  Opening a bill gets slower as lines are added to it, which shows once a bill
  grows to thousands of lines, as on a long company stay.
---
```

- **Always write the `benefit`.** A choice whose reason isn't written down
  can't be weighed against its drawback.
- **The description says what was chosen, and instead of what.**
- **On a feature or area**, it's a capability we've decided not to build, or
  a choice across all of it. On a capability, it's something it gives up on
  purpose. On a mechanism or component, what how it's built gives up.
- **A product tradeoff says what people get, never how.** "A booking holds
  one room", not "the booking form has one room field". A choice about how
  it's built, or how a screen is laid out, is a technical tradeoff on the
  component or mechanism.
- **Say it once.** Never write a rule that says what a tradeoff says, or a
  tradeoff and a gap for the same limit: one we mean to lift is a gap, one
  we've accepted is a tradeoff.
- **Mark the code** with `docqet:tradeoff tradeoff:<id>` where it looks wrong
  on purpose, so nobody "fixes" it.
- **A technical tradeoff you made while building is yours to record**, when
  it's [worth writing down](#whats-worth-writing-down). A product tradeoff
  is a person's choice: record it once they've made it.
- **A tradeoff isn't rated.** It carries no risk: someone already weighed its
  drawback and chose to live with it. A drawback that's worth worrying about
  means the choice isn't settled, so it isn't a tradeoff any more: delete it
  and its `docqet:tradeoff` annotations, and write the open decision, saying
  in its body what the choice is now. Never keep both.
- **Reversing it** deletes its file and its `docqet:tradeoff` annotations,
  and writes the gap, or the rule, it became.

## Decisions

A decision is a question about what's intended. That includes questions that
building something is meant to answer, which are most common while a
capability is a prototype.

```yaml
---
docqet: decision
id: second-instance
name: Second instance               # what it's about, in a few words
kind: technical
on: [mechanism:deployment]
affects:                            # optional: the outcomes it leaves open
  - outcome:reliability/ga/recovery
question: >-
  Once there's a second server, do releases switch over all at once, or one
  server at a time?
---
```

A rated one adds `impact`, `likelihood` and `reach` after `affects`, all
three or none: see below.

- **Its reference is `decision:<id>`.** Nothing in the code annotates one.
- **Every decision written down is open**, and shows with the gaps as
  what's open.
- **Never a gap or a tradeoff too.** A decision is not knowing whether the
  software should do something, or how. Once it's settled that it should and
  it doesn't, it's a gap, and what's unsure about how to close it goes in
  the gap's body. Once it's settled that it shouldn't, it's a tradeoff. The
  test is in [placing.md](placing.md#said-once). Writing two counts what's
  at stake twice, so a decision never affects a gap or a tradeoff, and
  `docqet check` says so.
- **Record one** when a question about intention comes up in your work that
  nobody has answered, you didn't need it answered to go on, and another
  answer would change what people rely on, as
  [what's worth writing down](#whats-worth-writing-down) says. Put it on
  what the answer would change. Write the question so that someone without your context can
  answer it, and put any options in it.
- **Answer one** only with a person's answer: delete its file, and write the
  answer where it belongs, as a rule, concept, capability, gap, tradeoff or
  whatever it became, in the same change. A decision answered with
  nothing to write down, such as "no", is just deleted. To help a person
  get to an answer, follow the
  [`docqet-resolve` skill](../docqet-resolve/SKILL.md).
- **Stay on the decision's side.** A product decision becomes product docs,
  or product gaps or tradeoffs. A technical one becomes mechanisms,
  components, or technical gaps or tradeoffs. A question whose answer is a
  mechanism or component is technical from the start.

### Rating a decision

A decision uses a gap's three ratings, `impact`, `likelihood` and `reach`,
and has a risk worked out from them the same way, which counts in exposure
and so lowers readiness. Answering it is then one of the steps that
would raise readiness. The ratings are optional, but all three or none:

- **Rate it unless its answer couldn't change anything people would rely
  on**, such as what something is called. Ask that as if people relied on
  what it's on: a question on a Prototype is rated as it would be on GA,
  and its risk is the same on both. Only a decision on drafts alone, which
  nobody can rely on, scores nothing whether rated or not. An unrated
  decision has no risk. Never leave one unrated to keep it out of exposure.
- **What it `affects` never gives it risk.** An outcome it leaves open is
  unmet, which costs maturity instead, so answering it is a step too,
  rated or not.

The scales are a gap's, with the same values, but **read about the change
its answer could bring, not about something biting**:

**Impact** is how bad it is for those it reaches if the answer changes what
they rely on. Ask a gap's questions in order of that change, and stop at the
first yes:

1. Could it leave something wrong that can't be fully put right, or that
   someone acted on without knowing, at a cost, such as data kept in a shape
   the answer rules out, or money worked out on terms it reverses?
   **`damaging`**
2. Could it stop someone getting done what they relied on it for, until
   something else is built? **`blocking`**
3. Would people adapt, with extra time, a new step or a new way of working,
   while what they get still comes out right? **`inconvenient`**
4. Otherwise, **`negligible`**. A decision that's `negligible` is usually
   better left unrated.

**Likelihood** is how likely it is that the answer changes what the software
does now, whenever it's given, with no year. When torn, pick the lower, and
say in its body why it could be higher:

- `certain`: whatever the answer, what it does now changes, such as a
  placeholder or a stopgap.
- `expected`: you'd bet the answer changes what it does now.
- `possible`: it could go either way.
- `unlikely`: you'd expect the answer to confirm what it does now.

**Reach** is a gap's, of the people the change would reach.

As with a gap, rate as if people relied on the capability, never lower or
higher for its level: the same question has the same risk on a Prototype and
on GA, and the level already shows in maturity. Rate only on what's
declared, as for a gap. Say in your report how you rated each decision you
add, so a person can correct it.

## Ratings, worked

For a hotel's front-desk software, whose clerks book rooms and take
payments, at one hotel or several of a group's, used only by the hotels'
staff. Each answer is the first question in the list that says yes, and the
reasons say which one. The last rows aren't written at all.

| Item | Impact, likelihood, reach | Why |
| --- | --- | --- |
| Gap: a clerk at one hotel can open and cancel another hotel's bookings | `damaging`, `possible`, `all` | Someone can do what they shouldn't, which is `damaging`. Every hotel's bookings are open to every other hotel's clerks: `all`. Nobody has yet, and you wouldn't bet on it: `possible`. |
| Gap: a booking saved as the server restarts can be lost, and nothing tests it | `damaging`, `unlikely`, `few` | Data lost, and the clerk may not know. Restarts mid-save are rare, and reach only the guest being booked. Rare and few lower likelihood and reach, never impact. |
| Gap: the room calendar can't be used from the keyboard | `blocking`, `possible`, `few` | A clerk who can't use a mouse can't pick dates by any route. None needs to today, though one could: `possible`. Were an accessibility duty a declared constraint, the gap would affect it, and leaving it unmet would be legal exposure: `damaging`. |
| Gap: bookings can't be found by the guest's name, so clerks scroll the day's list | `inconvenient`, `certain`, `most` | The booking is still found, with extra time. It's happening every day, to the usual clerk. |
| Decision, on a Prototype: may a clerk see the guests of the group's other hotels? Today they can | `damaging`, `possible`, `all` | If the answer is no, guests' details were seen by people who shouldn't have, which can't be undone. Its level never lowers its ratings. |
| Decision, on a Beta: does a cancelled room in a group go back to the group, or to everyone? | `inconvenient`, `possible`, `some` | Clerks would work a new way, with nothing left wrong. It could go either way, and reaches only group stays. |
| Decision: is a guest's time with the hotel called a stay or a visit? | none | Its answer changes nothing anyone relies on, so it's left unrated. |
| Cancelled bookings are never cleared out, though nobody sees them | Not written | Nobody relying on it or changing it would be misled, and nothing anyone relies on changes, however untidy. |
| Signing in can be tried without limit | Not written | Only the hotels' staff can reach it, so it bites only in circumstances the software doesn't have. Once guests can reach it, it's a gap. |
| An error message could say more | Not written | Nobody would assume otherwise, and what people get still comes out right. |

## What `affects` says

A level expects every outcome the rubric lists at it, and following a rule
says the rule holds. A gap, a tradeoff and a decision are the three ways of
saying "except here", and `affects` says which outcome, rule or constraint
each is about. Its meaning comes from what's
doing the affecting:

| `affects` → | An outcome | A rule | A constraint |
| --- | --- | --- | --- |
| **Gap** | Not met yet | Not held yet | Not kept to yet |
| **Tradeoff** | Not met, by choice | | |
| **Decision** | Open: unmet until it's answered | | |

What each kind may name:

| | Product | Technical |
| --- | --- | --- |
| Gap | outcomes, rules, constraints | outcomes, constraints |
| Tradeoff | outcomes | outcomes |
| Decision | outcomes | outcomes |

- **Write references**: `outcome:<quality>/<level>/<id>` (`docqet rubric`
  lists them), `rule:<id>` or `constraint:<id>`.
- **A gap affecting a constraint** says where the software doesn't keep to it
  yet. It shows on the constraint; its risk is its own, from what it's on.
- **Never anything else.** What an item is on is already what it's about, so
  it never affects a capability, feature or persona. Nothing affects a gap,
  a tradeoff or a decision: which to close first is for a task tracker, and
  one thing is never two docs. A tradeoff never affects a rule: a rule can't
  be broken by choice, so either the rule changes or it's a gap.
- **An outcome a gap or open decision affects is unmet**, rated or not, on
  each capability it's on, or built on what it's on, whose level expects it.
  The outcome's share comes off what that capability earns. An outcome
  a tradeoff affects counts as met: someone weighed it and chose.
- **A rule or constraint a gap affects** shows as not held on each
  capability it's on that follows it, and from Alpha leaves
  `outcome:functionality/alpha/holds-its-rules` unmet there, once however
  many it affects. Docqet works that outcome out: never name it in
  `affects` or `meets`, which `docqet check` reports. Name the rule or
  constraint.
- **`affects` never changes risk.** A gap's or decision's risk comes from its
  own ratings, whatever it affects.
- **Closing, reversing or answering** deletes the file with its `affects`, so
  nothing is left pointing anywhere.
