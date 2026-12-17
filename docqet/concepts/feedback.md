---
docqet: concept
id: feedback
name: Feedback
description: >-
  What someone using the software says about it, in their own words, such as a
  bug they hit or something they miss.
confused-with:
  - concept: concept:gap
    summary: >-
      where the software falls short, declared by the people who build it. Feedback is what a user said, which may point at a gap, a bug or neither.
  - concept: concept:problem
    summary: >-
      a pain a type of person has, declared once for all of them. Feedback is one user's words on one occasion.
---

It's neither [declared nor derived](declared-and-derived.md): it's collected
from users, and kept on the server, never in a repository.

Each piece can have one of four types, the same for every project and for the
people giving it as for the team:

- **Issue**: they hit something broken, slow or in their way. It's what they
  said, not a judgement: it may turn out to be a bug, a
  [tradeoff](tradeoff.md) or a [gap](gap.md).
- **Idea**: they want something added or changed.
- **Question**: they're unsure how something works or where it is.
- **Praise**: they like something as it is.

It has no type until a user or the team gives it one. An app can give its users
types of its own, in its own words. Each one counts as one of these four, so
the team sees the same four whichever app it came from.

A piece can have a **summary**, a line saying what it's about, so long feedback
can be read at a glance. The team writes it, or the user does where the app
asks for one. It never replaces what the user said.

Pieces about the same thing can be in a **group**, named for what they share,
such as "Split a payment", to see how many users mean it. Each piece is in one
group at most.

A piece is **open** until the team closes it, and **closed** once they're done
with it. Nothing has to be closed, and what's closed can be opened again. A group is
never open or closed itself: only the feedback in it is. Who's working on a
fix, and when it's due, is for the team's own tracker.

A piece's **metadata** is what's sent along with what the user said: the project and
where in the app they were, which every piece has, and whatever else the app's
team chooses to send, such as the app's version or the user's role.
