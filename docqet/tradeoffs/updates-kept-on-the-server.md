---
docqet: tradeoff
id: updates-kept-on-the-server
name: Updates kept on the server
kind: product
on: [capability:write-an-update]
description: >-
  Updates are written and kept on the server, rather than in the repository with
  the change they're about.
benefit: >-
  Anyone on the team can write, correct or take back an update at once, without
  git, and nothing piles up in the repository.
drawback: >-
  An update isn't reviewed with its change, can be forgotten, and can't be
  rebuilt from the repository if the server loses it.
---

An update isn't intention: it's what users are told. So it can be kept on the
server, as feedback is, while
[intention changes only in the repository](../rules/intention-only-from-repository.md).

Three alternatives were weighed:

- **In the commit message**, as a line Docqet reads. It adds nothing to the
  repository and is written with the change. But a merged commit can't be
  corrected, a squash merge can lose the update, and a change shipped switched
  off has its update before users have the change.
- **A file for each update, deleted once it's old.** It's reviewed with the
  change, checked with the docs, and easy to correct. But every fix is another
  commit, only people who use git can make one, someone has to delete the old
  ones, and users can't look back further than the team keeps.
- **A file for each update, kept for good.** Users can look back as far as they
  like, but the files never stop piling up in an app that ships every day.

The server won because the apps this is for ship all the time. Often there's no
release to gather updates for, and no version to say what users have, so someone
on the team says when an update is shown. Product owners and support can do
that, and fix the words, without waiting for a commit to go out.

What it gives up is made smaller by drafts: whoever makes the change can write
its update then, and it's published later.

Look again when updates are often forgotten, or a team needs them reviewed with
the code.
