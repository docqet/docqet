---
docqet: gap
id: attached-files-need-sign-in
name: Tools can't fetch the files on feedback
kind: product
on: [capability:send-events-to-other-tools]
impact: inconvenient
likelihood: expected
reach: some
description: >-
  An event links to the files on feedback, but only someone signed in can open
  them. A tool can't copy a screenshot into a ticket, so a person opens the
  link instead.
---

It bites only where sign-in is on. Where it's off, anyone who can reach the
server can open the links, tools included.

One way to close it is links that work without signing in, for a short time.
Whoever has such a link could see a user's screenshot, which may show something
personal, so how long they last matters.
