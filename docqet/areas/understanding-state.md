---
docqet: area
id: understanding-state
name: Understanding state
description: >-
  Where does what the software does differ from what was meant? What's
  worked out from its docs and evidence, each claim beside what backs it and
  how ready each part is, and what its users say of it.
---

[Intent as code](intent-as-code.md) is what people write down and keep true.
Understanding state is what Docqet works out from it, and how everyone
involved, technical or not, sees where the software stands against what was
meant. Read intent as code first: it introduces the format, its principles
and every concept, those that define what's worked out among them. This
area's features and capabilities say what can be done with it.

What's worked out says whether the software does what was meant. What users
say, its [feedback](../features/feedback.md), says whether what was meant is
what they need.

## Features name a thing, capabilities what's done with it

Docqet exists so that everyone with a stake in the software shares one view
of it: what it's meant to do, and where it stands against that. Pages,
screens and commands change. The things people work with, and what they do
with them, don't. So Docqet's own features and capabilities, in all five
areas, are named after those, never after the view that serves them today,
just as [delivery isn't a capability](intent-as-code.md#agnostic-of-implementation).

They follow the format's naming, as [feature](../concepts/feature.md) and
[capability](../concepts/capability.md) set out, and add only that a
capability's ID is its name:

- **A feature is a noun**, named after the concept or job it's about: Gaps,
  Personas, Readiness, Docs. Its description says what can be done with it.
- **A capability is a verb phrase**, one way of working with its feature to
  get a job done, as an imperative: Record a gap, View gaps, Narrow to some
  personas. Its ID is its name, such as `view-gaps`.
- **A capability's description says in more detail how it's used**: who
  does it, what they can do with it, and what it shows. "Gaps can be viewed
  together, searched, narrowed by any part of their risk, and sorted by it."
  It names no page, screen or command.
- **A new view isn't a new capability.** Two views of the same job, such as
  a page and a command, are one capability.
- **A job nothing does yet is a draft capability**, never a gap on a view.

| Feature                                      | What's done with it                                                    |
| -------------------------------------------- | ---------------------------------------------------------------------- |
| [Evidence](../features/evidence.md)           | Each claim seen beside what backs it                                   |
| [Findings](../features/findings.md)           | What's wrong in the docs, checked and viewed                           |
| [Stability](../features/stability.md)         | What each level expects, and whether each capability lives up to it   |
| [Gaps](../features/gaps.md)                   | Recorded, marked in code, and viewed by risk                           |
| [Tradeoffs](../features/tradeoffs.md)         | Recorded, marked in code, and viewed                                   |
| [Decisions](../features/decisions.md)         | Recorded, and viewed with the risk each carries                        |
| [Readiness](../features/readiness.md)         | Risk scored, exposure rolled up, maturity worked out, readiness viewed |
| [History](../features/history.md)             | How it's changed over time                                             |
| [Feedback](../features/feedback.md)           | What users and the team say, collected, sorted, counted and related to docs |
| [Updates](../features/updates.md)             | What changed, told to an app's users and seen beside the docs it's about |
| [Sharing](../features/sharing.md)             | One shared picture on a server                                         |
| [Authentication](../features/authentication.md) | Who's let in to the server: people and tools, through the team's identity provider |

## What's worked out

Readers put a [product's](../concepts/product.md) projects together: each doc
as the project that declares it wrote it, with what the others
[contribute](../concepts/contribution.md). From the result they work out two chains, each step building
on the one before it.

**Stability: what each capability claims, and whether it holds.**

1. **[Stability level](../concepts/stability-level.md)**: how much people can
   depend on a capability, declared by a person.
2. **[What the level expects](../capabilities/view-the-rubric.md)**: the
   [rubric](../concepts/rubric.md)'s outcomes for that level.
3. **[Whether it lives up to it](../capabilities/view-level-claims.md)**: each
   expected outcome, like each rule a capability follows, is a claim, with a
   [standing](#whats-open-and-what-holds): held, with evidence or on trust,
   not held, not held by choice, or open.

**Readiness: how what's open rolls up into how ready it is.**

1. **[Risk](../capabilities/score-risk.md)**: what's at stake in each gap, and each
   rated open decision, scored from the impact, likelihood and reach it
   declares alone, the same wherever it shows.
2. **[Exposure](../capabilities/roll-up-exposure.md)**: what the gaps and rated
   decisions on some capabilities put at stake together, led by the
   riskiest on each, on the same scale as risk and with its verdicts.
3. **[Maturity](../capabilities/work-out-maturity.md)**: how far along each feature,
   area, project, initiative, and what each persona uses, is, from what its
   capabilities earn of their levels: each expected outcome a gap or open
   decision leaves unmet earns nothing. Each falls in a
   [band](../concepts/band.md). Risk never changes it.
4. **[Readiness](../capabilities/view-readiness.md)**: how ready people can rely on
   each part being, as a recommendation: 100% less what's missing, the
   short of GA, the outcomes left unmet and what's at stake.
5. **[Steps](../capabilities/find-the-next-step.md)**: what would raise readiness most, and
   by how much: a gap to close, a decision to answer, or a capability to
   promote.
6. **[The way to full readiness](../capabilities/see-the-way-to-ready.md)**:
   everything between each part and 100%, and what each would give back.

Levels feed both chains: they set what's expected, declare maturity, and
weigh what's at stake in exposure. They never change a risk. None of what's
worked out is written down or in [state](../concepts/state.md), since each
needs every project that contributes to a capability.

## Where intention and reality differ

Docqet names the ways the software can differ from what's intended, so each
can be shown the same way and nothing is hidden:

| Shape                                                       | What it means                                                                             | Declared or derived |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------- |
| **[Open decision](../concepts/open-decision.md)** | What's intended isn't settled yet                                                         | Declared            |
| **[Gap](../concepts/gap.md)**                     | The software falls short of what's intended, in a way that needs work nobody has done yet | Declared            |
| **[Tradeoff](../concepts/tradeoff.md)**           | We chose this on purpose, with its benefit and drawback                                   | Declared            |
| **[Finding](../concepts/finding.md)**             | The docs are wrong or contradict each other                                               | Derived             |

Each declared one is a doc of its own, written once, that names the docs
it's on, and it's shown on everything it affects. One about several things is
one doc on all of them. Each is product or technical, and only on docs of its
kind: a shortfall with a visible effect and a technical cause is still one
doc, on the side where it's decided. Only what's worth writing down is
written: what someone would assume otherwise of, as things stand.
Nothing is on a project or an initiative: theirs are worked out.

| On                             | Open decisions                                                           | Gaps                                               | Tradeoffs                                     |
| ------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------- | --------------------------------------------- |
| Area                           | Ones whose answer becomes a rule or concept                              | —                                                  | A choice about that part of the business      |
| Feature                        | Ones whose answer adds a capability or rules one out                     | —                                                  | Capabilities we've decided not to build       |
| Capability                     | Ones whose answer changes what it does                                   | What people using it would notice                  | What it gives up on purpose                   |
| Persona or problem             | Ones about the world the software answers to                             | —                                                  | —                                             |
| Mechanism or component         | Ones whose answer becomes a tradeoff, a gap, or a mechanism or component | What only someone working on the code would notice | What how it's built gives up on purpose       |

Nothing is on a rule. A rule is decided once its doc exists, and a gap that
says a capability, mechanism or component doesn't hold to a rule yet is on
that doc, and affects the rule.

### What's open, and what holds

What's open is the open decisions and the gaps, and nothing else. Everything
else declared is taken to hold: a gap is how we say part of it doesn't yet.
Everything declared, such as what a capability does, each rule it follows,
and each outcome its level
[expects](../concepts/rubric.md), is a claim, and each claim
is in one of these standings:

| Standing                | When                                                                                      |
| ----------------------- | ----------------------------------------------------------------------------------------- |
| **Not held**            | A gap affects it, for all of it or a part                                                 |
| **Not held, by choice** | A tradeoff affects it: only an expected outcome                                           |
| **Open**                | An open decision affects it: only an expected outcome                                     |
| **Held, with evidence** | Something in the repository points at it as [evidence](../concepts/evidence.md) |
| **Held, on trust**      | Nothing affects it, which is the usual case                                               |

A gap wins over a tradeoff, a tradeoff over a decision, and all three over
evidence. Evidence is always optional: it shows how
we know something holds, and its absence is never open. A
draft capability claims nothing yet.
