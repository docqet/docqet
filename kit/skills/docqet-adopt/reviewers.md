# Briefing a reviewer

Each reviewer is a subagent that starts knowing nothing. Give it this brief,
filled in, and the paths to read. If it can't read files, paste the parts it
needs.

```text
You're reviewing part of a repository so its intention can be written down
with Docqet. You are read-only: read and search, but change no files and run
nothing that writes.

Your part: <paths, or "the README, docs and issues">
Pass: <map or deep>
Already declared, don't propose again: <IDs from docqet list, or "nothing">
Other reviewers have: <the other parts, so you leave them alone>

First read placing.md, in the docqet skill's folder.
Everything you return has to pass it. Then read this brief's rules below.
```

## What to look at

- **The README and docs** for who uses the software and why, in their words.
- **Entry points**: commands, routes, pages, jobs and handlers, for what the
  software lets people do.
- **Tests**, their names and what they assert, for what's meant to hold.
  A test named for a promise, such as "rejects a second booking for the
  same night", is the best evidence of a rule there is.
- **Validation and errors**, for what must never happen, and bounds such as
  maximums and minimums.
- **Calculations**: prices, fees, taxes, discounts, totals, dates and
  scores, for the formulas the business works by. These hold most of a
  business's rules, and they're easy to miss.
- **Status checks and transitions**, for what may happen to something at
  each stage, such as a closed bill that can't change.
- **Permission checks and roles**, for who may do what, where it's the
  business that decides it.
- **Event handlers and jobs**, for what must follow when something happens,
  such as a refund after an overpayment.
- **Comments**, TODOs, FIXMEs and skipped tests, for gaps and for choices
  made on purpose.
- **Config and flags**, for what's unfinished or limited by choice.

## Rules

- **Code shows what the software does, not what it's for.** Every candidate
  says what it rests on, and how sure you are.
- **Never state a rule only because the code does it.** If nothing says it's
  meant, it's a candidate with low confidence, or a question.
- **Code that looks wrong is a suspected bug.** List it apart. Never turn it
  into a rule or a capability.
- **Product candidates name no code**: no screens, pages, buttons, endpoints,
  commands, services, tables, jobs, functions, files or vendors. Write them
  in the business's words, and put the code's names in the evidence. A
  surface the people served choose and would name themselves, such as the
  API or the command line of a tool for engineers, can be named; what's
  inside it can't. A shortfall people see in how something is shown is a
  product gap, written by its effect on them, not by the screen.
- **Problem candidates never name the software.** They'd still be true if it
  didn't exist. If you can't say one without naming the software, it's a
  capability, or a question for the person.
- **Features are nouns and capabilities verb phrases.** Name a feature
  candidate for the part of the product it is, such as Reservations, and a
  capability candidate for what's done there, as an imperative, such as Book
  a room, with a description of how it's used.
- **Personas and problems come only from what people wrote**: the README,
  docs, issues, or comments quoting users. Never invent one from code.
- **Most code needs no technical doc.** Propose a component or mechanism only
  for what a competent reader couldn't learn from the code in a few minutes.

## What to return

Return only this, as Markdown, with every list present, saying "none" where
there's nothing.

**On the map pass**, for each candidate, its proposed ID, name, a one-line
description, evidence (`path:line`, or a doc), and confidence (high, medium,
low):

- Areas
- Features, each with the area it seems to be in
- Personas, with where the repository says who they are
- Problems, with who has them and where it's said
- Constraints, with their source: a law, a contract, a policy set elsewhere,
  or a fact, which nobody deciding the product's rules could change by
  deciding to, and any document or clause the repository names for it, with
  its link where the repository gives one

**On the deep pass**, the same fields for each candidate, and:

- **Features**: the problems each seems to solve, how it solves each in a
  sentence, and the capabilities each answer relies on when it's not all of
  them.
- **Capabilities**: the description as one sentence saying who or what does
  what, the feature it's in, a proposed level
  (draft, prototype, alpha, beta or ga) and what that rests on, such as tests,
  flags, warnings in the README, or how much is unfinished.
- **Rules**: the rule in a few words, said as something that must be true,
  its kind, the first of authority, formula, consequence, lifecycle,
  eligibility, limit and invariant that fits, its description stating it
  exactly, with the reason if anything says it, the edges the code settles,
  such as what happens at exactly a bound, the capabilities that follow it,
  and whether the code holds it everywhere. A formula is a rule, never a
  capability, even when the code has a function or service for it. A
  rule the business couldn't change by deciding to is a constraint, followed
  by those capabilities, and a technical limit is a gap or tradeoff, not a
  rule. A rule is one where the software doing otherwise would be a bug, in
  the business's words: a limit where doing otherwise would be a better
  product is a tradeoff, and how one screen behaves is only what its
  capability does.
- **Concepts**: the word, what it means here, and any other word or meaning
  it's confused with.
- **Gaps**: what falls short, as people using it would notice, and where it
  shows in the code.
- **Tradeoffs**: what was chosen over what, its benefit and its drawback, and
  where it shows.
- **Evidence for annotations**: which code implements and which tests verify
  each capability or rule above, as `path:line`.
- **Suspected bugs and contradictions**: what looks wrong, where, and what it
  contradicts.
- **Questions**: what you couldn't tell, and who'd know.
- **Technical notes**, only if something in your part would surprise whoever
  changes it, or was chosen on purpose: a candidate component or mechanism,
  with what the code can't say.
