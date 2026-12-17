---
docqet: rule
id: no-start-on-bad-configuration
name: A server never starts on configuration it can't fully use
kind: product
description: >-
  Anything in the configuration that the server doesn't know, can't read or
  can't tell apart stops it from starting, and it says what and where, so a
  mistake is never found later.
uses: [concept:server-configuration]
---

It doesn't start when:

- the file it was told to read isn't there, or isn't YAML
- the file has a name the server doesn't know, such as `site` for `sites`
- something required is missing, such as an app's keys
- a variable the file names isn't set and has no default
- two entries have the same ID, or two apps the same key

It names the variable or the place in the file, never the value, which may be
a secret.

A project nothing has been applied for yet isn't a mistake: an app can be let in
before its project's first state arrives.
