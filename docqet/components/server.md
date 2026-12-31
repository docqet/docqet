---
docqet: component
id: server
name: Server
description: >-
  `docqet serve`: the API that takes, hands back and removes applied states, and
  keeps feedback, updates and the tokens it issues, in SQLite, Turso or
  Postgres, with files in a directory or a bucket.
is: archetype:service
serves:
  - capability:apply-states
  - capability:remove-a-project
  - capability:preview-a-change
  - capability:read-the-api-reference
  - capability:view-a-product
  - capability:view-level-claims
  - capability:score-risk
  - capability:roll-up-exposure
  - capability:work-out-maturity
  - capability:view-readiness
  - capability:find-the-next-step
  - capability:narrow-to-an-initiative
  - capability:narrow-to-areas
  - capability:narrow-to-features
  - capability:narrow-to-personas
  - capability:view-problems
  - capability:view-personas
  - capability:view-problems-at-a-glance
  - capability:view-tradeoffs
  - capability:view-rules
  - capability:view-concepts
  - capability:view-entries
  - capability:search-the-docs
  - capability:view-mechanisms
  - capability:view-components
  - capability:view-findings
  - capability:view-the-rubric
  - capability:look-up-a-docqet-word
  - capability:decide-what-to-write
  - capability:give-feedback
  - capability:view-feedback
  - capability:add-feedback
  - capability:categorize-feedback
  - capability:relate-feedback-to-docs
  - capability:group-matching-feedback
  - capability:close-feedback
  - capability:delete-feedback
  - capability:choose-what-feedback-captures
  - capability:take-feedback-in-an-app
  - capability:view-updates
  - capability:write-an-update
  - capability:relate-an-update
  - capability:group-updates-into-a-release
  - capability:publish-an-update
  - capability:read-updates
  - capability:configure-a-server
  - capability:sign-in
  - capability:sign-out
  - capability:programmatic-access
  - capability:let-a-tool-act-for-you
  - capability:cut-off-a-tool
  - capability:connect-an-assistant
  - capability:send-events-to-other-tools
follows: [rule:only-the-cli-indexes]
---

How it works is in [Storage](../../docs/architecture/storage.md) and
[the server's API](../../docs/architecture/api.md). Who it lets in, and the
tokens it issues, are the [OIDC authentication](../mechanisms/oidc-authentication.md)
mechanism.

`/mcp`, for AI assistants, is a second way to the same API. Each of its tools,
in `api/internal/handlers/mcp`, makes a request to the API inside the server,
with the assistant's own token, so the API's checks are the only ones and the
two can't differ. A tool leaves out what an assistant doesn't need: where a doc's
code is, the figures behind the UI's charts, who gave feedback and their email, and who wrote an
update.

Every read starts from whole states, which `api/internal/cache` keeps by their
hash once they're read. Reads share them, so nothing may change one. How is in
[Storage](../../docs/architecture/storage.md#the-cache). Which commit is each
project's latest is kept as commits are applied, so what a read costs grows with
the projects on the server, not with their history.

What a read of a product answers is kept too, by `KeepAnswers` in
`api/internal/handlers/http`, until something is applied or removed. Everyone who
may read a product gets the same answer, so it's kept by its URL. A read that
answered differently by who asks couldn't go through it.

Events go out through `api/internal/webhooks`, in the background and only once
what they're about is stored. The same package writes each format a webhook can
have. How is in
[the server's API](../../docs/architecture/api.md#webhooks).
