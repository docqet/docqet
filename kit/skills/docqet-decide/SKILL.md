---
name: docqet-decide
description: Help a person answer one of a repository's open Docqet decisions. Gather what it's on and what waits on it, lay out the directions they could take and what each would change (the docs it becomes, the code, the gaps and tradeoffs it closes, opens or reopens, what it rules out, how hard it is to undo, who it reaches), and recommend one. Once they've chosen, delete the decision and write what the answer became, in one change. Use when someone asks to answer, close, resolve or think through an open decision, or which one to decide next.
---

# Answering an open decision

An open decision is a question about intention nobody has answered. You're
helping a person answer one: you gather what bears on it, lay out where they
could go and what each way would change, and recommend one. They decide.
Then you write down what the answer became.

Read the `docqet` skill first, in the folder beside this one: its
[SKILL.md](../docqet/SKILL.md), [gaps-and-decisions.md](../docqet/gaps-and-decisions.md),
which says what a decision is and what answering one deletes, and
[placing.md](../docqet/placing.md), which says where each answer belongs.

## What you can't decide

- **The answer is theirs.** Your recommendation is a proposal. Nothing is
  written until they choose, and a decision you answered yourself is still
  open.
- **So is the wording you write for them.** A new rule's `why`, a
  constraint's `source`, a capability's name: show it as it would be
  written, and write it once they confirm it or change it.
- **What the code does isn't the answer.** The docs or code often lean one
  way already, sometimes because someone assumed the answer without saying
  so. Point it out, and let them confirm it or not.
- **Levels stay as they are**, unless they say otherwise. An answer can
  change what a capability does without changing its level.

## 1. Pick the decision

If they named one, take it. Otherwise list them with `docqet list decisions`,
narrowed with `--on <reference>` or `--kind`, and recommend where to start:
one the work at hand waits on, which `docqet touches` on the code shows, or
a rated one whose risk counts on the highest levels, which `docqet show`
gives. Take one decision at a time.

## 2. Gather what bears on it

- **The decision**: `docqet show decision:<id>`, for its question, what it's
  `on`, what it `affects`, its ratings and what its risk counts on. Read its
  body too.
- **What it's on and what it affects**: `docqet show` each. For a capability,
  its level, rules, constraints, and its other gaps, tradeoffs and decisions.
  For a gap or tradeoff it affects, what it says, and a tradeoff's benefit
  and drawback.
- **What's next to it**: `docqet list decisions --on <reference>`, and the
  same for `gaps` and `tradeoffs`, for each doc it's on. Another decision may
  be the same question, or wait on this one. A tradeoff may already assume an
  answer.
- **The code**: the evidence `docqet show` lists for what it's on, and the
  code where the answer would land.
- **Why it was asked**: `git log --format='%h %ad %s' -- <its file>`, and
  that commit's diff, for what the work was when it came up.
- **The rest of the product**, in a project that's part of one: the same
  commands with `--product`, since another project may declare what it's on,
  or have answered something like it.

Keep this read-only. If a lot needs reading, read-only subagents can gather
it in parallel. Otherwise read it yourself.

## 3. Say what's being asked

Before any options, tell them:

- **The question**, in a sentence they can answer without your context.
- **What's already assumed**: the docs and code that lean one way, each with
  its reference, and which way. When something written already takes an
  answer, such as a tradeoff whose benefit rests on it, answering may just
  be confirming that.
- **Whether it's really one question.** If it's two, say so, and propose
  splitting it.

## 4. Lay out the directions

Give two to four directions that really differ, each said as the person
would say their answer. Include "not yet" when it's real, by narrowing the
question or leaving it open, and say what leaving it open keeps costing: its
risk, and the claims it leaves unvouched for. Never add a direction just to
be knocked down.

For each direction, under the same headings so they can be compared:

- **What it becomes**: each doc it would write or change, by type and
  proposed ID, on the decision's side. A product decision becomes rules,
  constraints, capabilities, concepts, or product gaps or tradeoffs. A
  technical one becomes mechanisms, components, or technical gaps or
  tradeoffs. Some answers, such as "no", become nothing.
- **What happens to what it affects**: for each gap or tradeoff it
  `affects`, whether it's closed, kept, reworded, turned into the other, or
  reopened. For each outcome, whether it's claimed again or now falls short.
- **What it means for the code**: nothing, a small change, or work to build,
  and whether the levels of the capabilities it's on allow that change, as
  [stability.md](../docqet/stability.md) says.
- **What it rules out, and how hard it is to undo**: a doc is easy to
  delete. Data, formats and anything other teams or projects build on are
  not.
- **Who it reaches**: the personas it's for, and the other projects of the
  product.
- **What it opens**: new questions it would raise. Each becomes a decision of
  its own, and isn't answered here.

Then recommend one, and say why, from what the repository shows. When torn,
recommend the one that's cheapest to undo.

Keep each direction short. Then ask, in one message, which direction they
choose, and whether the wording of anything new is right.

## 5. Take their answer

- **They chose a direction**: write it, as in step 6.
- **They chose something you didn't offer**: work out what it would change,
  as in step 4, and say so before writing it.
- **They answered part of it**: write what's answered, and narrow the
  decision to what's left: its question, `on`, `affects` and ratings.
- **They need time**: leave it open. If the conversation sharpened the
  question or found its options, offer to rewrite its question and body to
  carry them, so whoever comes back to it doesn't start over.

## 6. Write the answer

In one change:

1. **Write what it became**, as [docs.md](../docqet/docs.md) and the file for
   its space say, placed with [placing.md](../docqet/placing.md). Check
   what's already on the same docs first: each thing is said once.
2. **Update what it affected**: close a gap by deleting its file and its
   `docqet:gap` annotations, reword a tradeoff, or turn one into the other,
   as the answer says.
3. **Annotate code that already holds to the answer**, such as
   `docqet:implements constraint:<id>`, where it's true, as
   [annotations.md](../docqet/annotations.md) says. Code the answer needs
   that nobody has built yet is a gap, unless they ask you to build it now.
4. **Delete the decision's file.** Nothing annotates a decision, but a doc's
   body can still mention it: search for its ID, and change any such text.
5. **Record the questions it opened**, with their agreement, each a decision
   of its own, rated as [gaps-and-decisions.md](../docqet/gaps-and-decisions.md)
   says.
6. **Run `docqet check --changed`**, and fix what fails it.

## 7. Finish

Follow the docqet skill's [before you finish](../docqet/SKILL.md#before-you-finish).
Report the answer and what it became, what changed in the code, the gaps and
decisions it opened with their ratings, and what's still waiting on someone.

Don't commit unless you're asked to.
