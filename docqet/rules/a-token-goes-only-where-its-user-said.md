---
docqet: rule
id: a-token-goes-only-where-its-user-said
name: A token is sent only to a server its user named
kind: product
description: >-
  A token is sent only to a server its user named, never to one only the
  repository names, since whoever wrote the repository could then collect it.
---

It covers any token someone gives Docqet to send, whether it's CI's own or one
that lets a tool act for them. With such a token and a server only the
repository names, nothing is sent, and they're told to name the server.

- **Named by the user**: given with the command, or set where it runs, such as
  in the CI job. The token is sent, even if the repository names another server.
- **Named only by the repository**: refused, even when it's the right server,
  since nothing can tell that it is.

Signing in from the command line isn't affected. What that keeps comes from the
server signed in to, and is only ever sent back to it.
