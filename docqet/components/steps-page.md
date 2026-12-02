---
docqet: component
id: steps-page
name: Steps page
description: >-
  Steps, `ui/src/pages/steps`: what would raise readiness most, within
  the scope, grouped by kind, each kind most first.
within: component:ui
serves: [capability:find-the-next-step]
---

It answers "what should we do next, and how much would it help?" for
whatever the scope leaves showing, and has no filter of its own. It shows
only the steps, not every open gap and decision: those are on the pages of
what they're on. A doc page's rolled-up step opens it with `?for=` naming
that doc as well as `?in=`, so the figures stay that doc's.

Steps are drawn by `ui/src/components/steps/Steps.tsx`, here and on every
doc page's Steps tab, which is the one place a doc page shows them: its
Overview only names the biggest step and how much it would add, linking
there. A rolled-up step opens this page with `?in=` naming its part, and the
server's `/status?in=` keeps every figure that of the scope, so the part's
steps add what they added one level up. The page's `?in=` is the whole way
there, each part opened in turn, comma-separated, such as
`area:guests,feature:stays`: its breadcrumb is drawn from it, and only the
last part goes to the server.
