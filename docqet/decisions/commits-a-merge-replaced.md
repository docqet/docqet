---
docqet: decision
id: commits-a-merge-replaced
name: Commits a merge replaced
kind: product
on: [capability:publish-an-update]
impact: inconvenient
likelihood: possible
reach: some
question: >-
  When merging a change replaces its commits, as a squash or a rebase does, how
  does an update that names the old ones find out it's live?
---

An update drafted before the merge names commits that never reach the main
branch. Marked to publish once it's live, it waits until someone notices, and
its change is listed again among those with no update. Teams that keep their
commits when they merge never see this.

- **Someone names the new commits** after the merge. It works today, but only
  if they remember.
- **Updates are drafted only after the merge.** Nothing to correct, but whoever
  made the change writes it later, with less in mind.
- **Docqet matches the old commits to the new one**, such as through the change
  request they came from. Nobody has to do anything, but it depends on where
  the code is kept.
- **The team sees which updates are stuck**, and corrects them then.
