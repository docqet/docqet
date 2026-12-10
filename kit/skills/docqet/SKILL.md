---
name: docqet
description: How to read and keep current a repository's Docqet docs (capabilities, features, areas, rules, concepts, personas, problems, constraints, initiatives, mechanisms, components, archetypes, gaps, tradeoffs, open decisions, stability levels) and its docqet:implements, verifies, gap and tradeoff annotations. Use in any repository with a docqet.yaml, before changing its code, tests or docs, to learn what the change touches and what it must keep; while changing them, to update the docs and annotations in the same change; and when a product decision is needed that nobody has made. To bring Docqet to a repository, or a part of one, that has no docs yet, use the docqet-adopt skill. To help a person resolve a gap, tradeoff or open decision, or weigh a choice before making it, use the docqet-resolve skill. To work out with a person what docs something they have in mind should be, use the docqet-shape skill.
---

# Docqet

Docqet separates what software is meant to do from what it does. People
declare the intention in small Markdown docs beside the code. Code and tests
point back at it as evidence, and tools derive the rest: evidence, risk,
maturity, readiness and findings. Your job in a Docqet repository is to read the
intention before you change anything, keep it true as you change things, and
leave decisions about intention with people.

Docqet informs the work and doesn't direct it. How to plan, build, test,
review or promote is the project's own way of working, in its instructions
and skills. This skill says only what Docqet needs along the way.

## The `docqet` command

Everything here goes through `docqet`. It reads the docs and annotations in
the working tree, uncommitted changes included, so it always shows your change
as it stands. Use it rather than searching the docs yourself: it resolves
references, follows links in both directions, and checks what grep can't.
Every command takes `--json`.

| When                             | Run                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------- |
| Before planning a change         | `docqet touches <paths>`, or `--base origin/main` for a whole branch          |
| Reading one doc                  | `docqet show <reference>`                                                     |
| Finding docs of a type           | `docqet list <kind>`, such as `docqet list capabilities --area guest-stays`   |
| Where something stands, and what would help it most | `docqet status`, or `--for <reference>`, such as `--for feature:room-search` |
| What a level expects             | `docqet rubric`                                                            |
| Changing an ID                   | `docqet show <old>` for what names it, then change them all                   |
| Before finishing                 | `docqet check --changed`                                                      |

In a project that's part of a product, `--product` adds the product's other
projects, as the server last applied them, to `show`, `list`, `touches`,
`status` and `check`. Reads of this project as the server has it (`--remote`) aren't built
yet. When one of these says the server needs sign-in, ask the person to run
`docqet login`, since it opens a browser for them, and then run the command
again. Don't try to sign in yourself. In a repository with several projects, read another project's docs by
running the same command in its folder, with `docqet -C <folder>`.

## Where things are

A Markdown file is a Docqet doc when its frontmatter has `docqet`, its type.
Docs can be anywhere in the repository, and `docqet list` finds them wherever
they are. Most projects keep them in the recommended layout:

```text
docqet.yaml                                 the project's id and name, and its product
docqet/
├── personas/                               who it serves
├── problems/                               the pain points it's there to solve, never naming it
├── constraints/                            rules from outside, which nobody here can change by deciding to
├── areas/                                  groupings of features, so a big product can be seen a part at a time
├── features/                               a part of what the product offers, naming its area
├── capabilities/                           one result it produces, naming its feature; the only docs with a level
├── rules/                                  one business rule per file, of its kind: how the business runs, which the software keeps
├── concepts/                               what a word means in the product
├── initiatives/                            bodies of work, such as the MVP, naming the personas they're for
├── mechanisms/                             how something works across the whole project
├── components/                             one area of the code, the capabilities relying on it, and the bigger component it's within
├── archetypes/                             the kinds of component, such as a CLI, a service or a job
├── gaps/                                   what falls short and is meant to be closed, naming the docs it's on
├── tradeoffs/                              what was chosen over an alternative, naming the docs it's on
├── decisions/                              questions about intention nobody has answered, naming the docs they're on
└── contributions/                          this project's part of a capability another project of the product declares
.docqet/                                    written by `docqet`, gitignored, never edited
```

Personas, problems and constraints are the problem space: why the software
exists, and what any solution must keep to, never naming the software. The rest is the
solution space. Areas, features, capabilities, rules, concepts and
initiatives are product docs: what it does, seen from outside, in the
business's words. Mechanisms, components and archetypes are technical docs: how it's meant
to be built, seen from inside, in the code's words. Gaps, tradeoffs and open
decisions are each `product` or `technical`, and name the docs they're `on`.
Links only point toward why: technical docs to capabilities, features to the problems they
solve, and whatever keeps to a constraint to the constraint. Within a space
they point up: a capability names its feature, and a feature its area.

Every doc starts by saying what it is: `docqet`, its type, and `id`, its ID,
such as `no-double-booking`, which names one thing across the whole product.
Everything else names it by reference, `<type>:<id>`, such as
`rule:no-double-booking`, in frontmatter and annotations alike, and
`docqet show` lists everything that names it. A file's name and the folders
it's in mean nothing, so rename or move files freely. Put a new doc where the
project keeps others of its type, named after its ID. Changing an ID is a
breaking change: change the ID and every reference to it in the same change.
`docqet show` lists what names it, and `docqet check` reports any reference
left behind.

Each doc's structure is its YAML frontmatter. Its body is free Markdown that
nothing reads. [docs.md](docs.md) says which file has each type's fields.

## Before a change

1. **Find what the change touches.** Run `docqet touches` on the files or
   folders you're about to change. It lists what their annotations name, the
   capabilities relying on the components there, and each capability's level,
   rules, gaps, tradeoffs and open decisions. When a task is described in
   product terms, find its capabilities with `docqet list capabilities`, and
   look for the code through the components that list them.
2. **Read each capability it touches** with `docqet show`: its `stability`,
   the personas who use it, the problems it solves, through its feature, and the personas who have them, the rules and
   constraints it `follows`, its gaps, tradeoffs and open decisions, worked
   out from those that name it in `on`, and the evidence for each. Show those
   rules and constraints too, for their description, each gap, tradeoff or decision whose detail matters, such as
   `docqet show gap:calendar-needs-a-mouse`, and the concepts for any term
   you're unsure of. A capability has one level, even when several projects
   of a product build it: the level of the project that declares it, which
   `docqet show <ref> --product` gives.
3. **Read the technical docs** for the code: the components and mechanisms
   `touches` names, with `docqet show`. Mechanisms apply to every capability,
   so `docqet list mechanisms` too. A `docqet:tradeoff` comment marks code
   that's wrong-looking on purpose. Leave it as it is unless the task is to
   change that choice.
4. **Check what the level allows** before planning. See
   [stability.md](stability.md). A part several capabilities share holds to the
   strictest of their levels, and `touches` lists every capability relying on
   it.

When `touches` finds nothing, the change may still create something that
belongs in Docqet. Keep going and see the next section.

## Keeping it current

Update Docqet in the same change as the code. Write only what's new or
changed, not docs to fill in the structure.

| What happened                                                              | What to write                                                                                                                             |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| The software can now do something new for someone                          | A capability, at the level the user gives, in the feature it's part of. A new part of the product is a new feature, with the problems it `solves` and how. Ask which when it isn't clear. |
| Someone has a pain the software is meant to solve, and the user confirmed it | A problem, naming the personas who have it, in the `solves` of every feature that solves it                                               |
| Something nobody deciding the product's rules can change binds it, such as a law, and the user confirmed it | A constraint, with its `source`, named by the problems it bounds with `subject-to`, followed by the capabilities that keep to it, and respected by a rule only when the rule promises something more specific |
| A capability was asked for and not started                                 | A capability with `stability: draft`                                                                                                      |
| Something about the business must always or never happen, and the user said so | A rule, linked from every capability that follows it                                                                            |
| A rule or constraint is followed but not held yet                          | A product gap `on` the capabilities that don't hold it, with it in its `affects` |
| Something the software should do, by a capability, rule, constraint or its level, and doesn't yet | A gap, a doc of its own with its `kind` and the docs it's `on`: product, on the capabilities, if people using them would notice, however it's shown; technical, on the component or mechanism, if only someone working on the code would |
| Something better was given up, by choice, for something valued more       | A tradeoff, a doc of its own with its `kind`, the docs it's `on`, its `benefit` and `drawback`, and `docqet:tradeoff` on the code where it shows |
| Nobody knows whether the software should do something, or how              | An open decision, a doc of its own with its `kind` and the docs it's `on`. Ask first if the answer changes what you build |
| A decision was made                                                        | Delete its file, and write the answer as whatever it became |
| A tradeoff is questioned, or a gap turns out to be unsettled               | Delete it and its annotations, and write the open decision in its place, its body saying what the software does now |
| A gap was closed                                                           | Delete its file and its `docqet:gap` annotations, which `docqet show gap:<id>` lists |
| Code now implements or verifies a rule, capability, mechanism or component | A `docqet:implements` or `docqet:verifies` annotation on it. See [annotations.md](annotations.md)                                         |
| A new area of code has something the code can't say                        | A component, with `docqet:implements` on its entry points, `within` the bigger component it's part of, if any. Most code needs no doc        |
| A new kind of component appears, such as the first job                     | An archetype, named by the component with `is`                                                                                            |
| How something already documented works has changed                         | Its body, so it no longer says something untrue                                                                                           |
| A business word is used in a new sense, or a new one appears               | A concept, or a change to it                                                                                                              |
| Work was grouped into an initiative, or taken out of one                   | The capability's `included-in`, or the initiative's `for`, added or removed, and a doc for a new initiative, deleted once nothing links it         |
| A doc's ID needs to change                                                 | The new ID, and every link and annotation `docqet show` lists naming the old one, changed in the same change                              |
| Code that an annotation names was deleted or moved                         | Move or remove the annotation with it                                                                                                     |

Write only what someone relying on the software, changing it or deciding
about it should know of, as it stands, and only from your own work: what you
notice elsewhere goes in your report. Software always falls short somewhere,
and a short list of real gaps is worth more than a complete one.
[What's worth writing down](gaps-and-decisions.md#whats-worth-writing-down)
has the tests.

Before writing a new doc, place it: [placing.md](placing.md) says which
space and type it belongs in, and what words keep out of each. Whether
something is a rule, constraint, gap, tradeoff or decision, or none of
them, is settled by [said once](placing.md#said-once), not by the table
above. Each thing is said once, as one kind of doc: a gap, a tradeoff and a
decision are three answers to whether the software should do something, so
one thing is never two of them, and a choice is a tradeoff or a rule, never
both. Check what's already on the same docs
before adding one.
[gaps-and-decisions.md](gaps-and-decisions.md) covers gaps, tradeoffs and
decisions, including how to rate a gap's or decision's impact, likelihood and
reach. [docs.md](docs.md) covers what every doc keeps to, and which file has
the fields for its type.

Product docs, and the product gaps, tradeoffs and decisions on them, never
name pages, buttons, endpoints, tables or functions, so a redesign doesn't
make them wrong. They may name a surface the people served choose and would
name, such as the API or the command line of a tool for engineers. A
shortfall people see in how something is shown is still a product gap,
written by its effect on them. How it's built and shown, and why, goes in
mechanisms' and components' bodies. Technical docs use the code's names. A shortfall
with a visible effect and a technical cause is still one doc: a product gap,
with `docqet:gap` on the code that causes it, or, when it comes from a choice
about how it's built, a technical tradeoff or gap that says in words what
people see.

## What you decide, and what you ask

Intention belongs to people. You can propose it, but it counts only once a
person has stated or confirmed it.

| Who decides | What                                                                                                                                                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A person    | What the software should do, its rules, the problems it solves and who has them, each capability's level, which feature a capability is in, which initiatives it's part of, whether a gap is closed later or accepted as a tradeoff                                     |
| You         | Annotations, what a technical doc says about how the code works, gaps you left in your work and each one's impact, likelihood and reach, the ratings of decisions you record, and tradeoffs in how you built something, all listed in your report |

- **The user's request is a decision.** When they say what the software should
  do, write it down. When they say a rule, write the rule.
- **Ask when the answer changes what you build** and the repository can't
  answer it: a rule nobody stated, who something is for, a behavior the docs
  and the code disagree on. Ask once, with your recommendation, and group
  questions rather than stopping at each one.
- **Otherwise don't stop.** Take the simplest path that keeps every option
  open, record the question as an open decision on what its answer would
  change, and say so in your report.
- **Never encode a bug as intention.** Code that contradicts a rule is a gap
  or a bug, not a reason to change the rule. Code doing something no doc
  mentions is a question, not a rule. Intention read from code repeats the
  code's bugs.
- **Never change a capability's `stability`** unless the user tells you to.
  Promoting it is described in [stability.md](stability.md).

## Before you finish

1. **Run `docqet check --changed`** and fix every finding that fails it in what
   you changed: invalid frontmatter, a link or annotation that doesn't
   resolve, a rule no capability follows, an outcome that isn't in the
   rubric. Leave findings that were there before your change alone, unless
   the task is to fix them. In a product, a link or annotation naming a doc
   another project declares is an advisory `defined-elsewhere`:
   `docqet check --product` confirms it's declared there. An advisory
   finding, such as a feature that solves no problem yet, doesn't fail the
   check: never invent a problem to clear one. Propose it to the user
   instead, or propose taking the part out if nothing seems to need it.
2. **Check what it can't**, since it reads frontmatter and annotations, never
   meaning:
   - Every annotation you added is true: the test checks the rule, the code
     enforces it.
   - Nothing is in both the frontmatter and the body.
   - No doc holds a secret, a real person's details, or real client data.
3. **Look again at each doc you added**, as someone who didn't write it:
   - Take each gap, tradeoff and decision through
     [what's worth writing down](gaps-and-decisions.md#whats-worth-writing-down)
     again. One nobody would be misled by, one that bites only in
     circumstances the software doesn't have, or one outside your work,
     comes out, and goes in your report if it's worth a person's look.
   - Take it through the [said once](placing.md#said-once) steps again,
     from the first. A gap that's only what its level says, or a bug you'll
     fix, comes out, and so does a second doc for something one already
     says. A rule where doing otherwise would be a better product
     is a tradeoff.
   - Read a product doc, or a product gap, tradeoff or decision, for the
     [words that don't belong](placing.md#words-that-dont-belong): no
     screen, page, button, endpoint, table or function.
   - Ask each rating's questions again, in order, for every gap and
     decision, and compare it with the
     [worked ratings](gaps-and-decisions.md#ratings-worked). Nothing is
     lowered because what it's on is early, nothing is raised for a
     condition nobody has declared, and a decision is unrated only if its
     answer couldn't change anything people would rely on.
   - Check a feature's name is a noun, a capability's a verb phrase, and a
     problem says nothing about the software.

Then tell the user, in a short **Docqet** section at the end of your report:

- What you changed in the docs and annotations.
- What's waiting on them: intention you inferred that needs confirming,
  questions you recorded as open decisions, and gaps and tradeoffs you added,
  each with its impact, likelihood and reach, and any assumption a rating
  rests on.
- Candidates: what you noticed outside your work that might be worth a gap,
  tradeoff or decision, each in a line, written only if they say so.

## Committing

Don't commit unless you're asked to.

## More

Read only the file the work needs:

| When                                                    | Read                                                                      |
| ------------------------------------------------------- | ------------------------------------------------------------------------- |
| Writing or changing any doc                             | [docs.md](docs.md), then the file for the doc's space that it names       |
| Deciding which space and type something belongs in      | [placing.md](placing.md)                                                  |
| Adding or closing a gap, tradeoff or decision           | [gaps-and-decisions.md](gaps-and-decisions.md)                            |
| Adding or moving an annotation                          | [annotations.md](annotations.md)                                          |
| Deciding what a level allows, or promoting a capability | [stability.md](stability.md)                                              |
| Naming an expected outcome                              | `docqet rubric`                                                           |
| Bringing Docqet to code that has no docs yet            | The `docqet-adopt` skill, in [../docqet-adopt/](../docqet-adopt/SKILL.md) |
| Helping a person resolve a gap, tradeoff or decision    | The `docqet-resolve` skill, in [../docqet-resolve/](../docqet-resolve/SKILL.md) |
| Turning what a person has in mind into docs             | The `docqet-shape` skill, in [../docqet-shape/](../docqet-shape/SKILL.md) |
