---
docqet: decision
id: code-from-private-repositories
name: Code from private repositories
kind: technical
on: [component:ui]
affects: [tradeoff:code-fetched-by-the-browser]
question: >-
  The UI a server serves can show a place's code only from a repository the
  browser can read without signing in, so a private repository's code is
  seen only through a link to its host. The server can't fetch it for the
  browser, since no client code may pass through it. Should the browser sign
  the reader in to the host itself, with each host's own sign-in, such as a
  GitHub or GitLab app, or take a token the reader gives it and keep it in
  the browser, or should private code stay behind its link?
---
