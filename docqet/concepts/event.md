---
docqet: concept
id: event
name: Event
description: >-
  Something that happened on a team's server that its other tools can be told
  of, such as feedback being received.
confused-with:
  - concept: concept:webhook
    summary: >-
      where events are sent. One event can go to several webhooks, or to none.
  - concept: concept:update
    summary: >-
      what an app's users are told has changed for them. An event is for the
      team's tools, and no user sees one.
---

An event has a type, named for what it's about and what happened to it, such as
`feedback.received`, and the time it happened. It holds what was so then: what
happens to the same thing later doesn't change it.

There's one type so far:

- **Feedback received** (`feedback.received`): new [feedback](feedback.md) was
  kept, whether a user gave it in an app or someone on the team added it.
  Sorting, grouping and closing feedback aren't events.

An event says what happened, never who did it: one about feedback leaves out
which user gave it, and its metadata. What the user wrote is in it as they
wrote it, even when that says who they are.
