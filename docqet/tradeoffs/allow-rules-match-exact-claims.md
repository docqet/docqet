---
docqet: tradeoff
id: allow-rules-match-exact-claims
name: Allow rules match exact claims
kind: technical
on: [mechanism:oidc-authentication]
description: >-
  Allow rules are JSON maps of claims compared for equality, not patterns or
  expressions such as CEL.
benefit: >-
  A rule says plainly what it lets in, and the server can see, and refuse at
  startup, a rule that would let in anyone.
drawback: >-
  One rule for each repository or account where a pattern would do. The
  rules are JSON in an environment variable, which needs careful quoting,
  since the server has no configuration file.
---

Vault and AWS allow wildcards, and Kubernetes and Google take CEL
expressions. Claims such as GitHub's `repository_owner` and Google's `hd`
already cover a whole organization exactly.

Look again when someone needs a pattern no claim covers.
