---
docqet: concept
id: feedback
name: Feedback
description: >-
  What someone using the software, or on the team that builds it, says about it
  in their own words, such as a bug they hit or something they miss.
confused-with:
  - concept: concept:gap
    summary: >-
      where the software falls short, declared as a doc by the people who build it. Feedback is what someone said, which may point at a gap, a bug or neither.
  - concept: concept:problem
    summary: >-
      a pain a type of person has, declared once for all of them. Feedback is one person's words on one occasion.
---

It's neither [declared nor derived](declared-and-derived.md): it's collected
from people, and kept on the server, never in a repository.

Each piece is from one of two:

- **A user**, who gives it in the app, or tells someone on the team, who adds
  it for them.
- **The team**, who add what they notice themselves. An agent adds it on behalf
  of the person it's working for, so it's the team's too.

Only users are [counted](../rules/a-user-counts-once.md), so how many said
something is never raised by the people who build it.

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
asks for one. It never replaces what was said.

Pieces about the same thing can be in a **group**, named for what they share,
such as "Split a payment", to see how many users mean it. Each piece is in one
group at most.

A piece is **open** until the team closes it, and **closed** once they're done
with it. Nothing has to be closed, and what's closed can be opened again. A group is
never open or closed itself: only the feedback in it is. Who's working on a
fix, and when it's due, is for the team's own tracker.

A piece's **metadata** is what's sent along with what was said. Every piece has
the project it's about. One given in an app has where in it the user was, and
whatever else the app's team chooses to send, such as the app's version or the
user's role. One the team added has how they added it, such as from the command
line, and who did.

Two things that can come with it are kept apart from its metadata:

- The user's **email**, with whether they said they can be written to.
- The **error's details**: what broke and where in the code, the browser, and
  the app's last messages before it. An issue where nothing broke can have the
  browser and the messages alone.
