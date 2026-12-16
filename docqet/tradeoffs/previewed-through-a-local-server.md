---
docqet: tradeoff
id: previewed-through-a-local-server
name: A preview is sent to a server on the same machine
kind: product
on: [capability:preview-a-change]
description: >-
  Engineers run the same server their team does, on their own machine, and
  send it their work to see, rather than the command line showing it itself.
benefit: >-
  A preview looks exactly as the team's server will show it, since it's the
  same one, and the command line stays small, with nothing to build or
  install for it.
drawback: >-
  Engineers start a server first, which in practice needs Docker, and send
  their work again after each change to see it. Code is shown as it was last
  pushed, not as it is on their machine, so it can be off by the lines
  changed since, and a private repository's is only linked to.
---

Two others were weighed. With the pages in the command line itself, they'd be
built on each engineer's machine, or committed to the repository whenever they
changed. A separate image that reads the repository would show changes on
reload, and the code as it is on the machine, but it would be one more thing
to build and publish, with the repository shared into it.
