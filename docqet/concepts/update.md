---
docqet: concept
id: update
name: Update
description: >-
  What one change means for the people using an app, written for them by the
  team that made it.
confused-with:
  - term: Changelog
    summary: >-
      a record of everything that changed, for the people who build on the
      software. An update is only for what its users would notice.
  - concept: concept:release
    summary: >-
      a named set of updates that go out together. An update is one change, in a
      release or on its own.
---

It belongs to a change, not to a version, so an app that ships all day has
updates as much as one with numbered [releases](release.md). It's a **draft**
until the team publishes it, or it's live when they've marked it to publish
then, and dated by when that is. It's kept on the server,
never in a repository.

Most changes have none, since users wouldn't notice them. Each update has:

- **A kind**: **new**, **improved** or **fixed**. An app can call these
  something else.
- **A title**: one plain line, at most 80 characters.
- **More**, if it helps: a few sentences, with lists and links, but no headings.
  A link can go to another site or to somewhere in the app itself.
- **Attachments**, if they help: up to five images or videos, and nothing else,
  each with a description for people who can't see it. A longer video is a link.

An update says what it's **about**, the docs it changed something in, and which
[feedback](feedback.md) it **answers**, a piece or a group. That, its commits,
and who drafted and published it are only for the team.
