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

Each piece is sorted as one of four, the same for every project:

- **Bug**: something doesn't work as they expected. It's what they said, not
  a judgement: it may turn out to be a [tradeoff](tradeoff.md) or a
  [gap](gap.md).
- **Feature request**: something they want it to do.
- **Question**: something they couldn't work out.
- **Praise**: something they like.

It's **waiting** until the team settles it, and **settled** once they've said
what came of it: the doc it became, a fix, or nothing and why. Who's working
on a fix, and when it's due, is for the team's own tracker.
