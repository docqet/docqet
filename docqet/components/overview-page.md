---
docqet: component
id: overview-page
name: Overview page
description: >-
  The UI's home, `ui/src/pages/overview`: the product at a glance, the first
  thing anyone opening the UI sees.
within: component:ui
serves: [capability:view-problems-at-a-glance, capability:find-the-next-step]
---

It answers "where does it stand, at a glance?" for someone who has a minute.
It's titled Overview, not after the product, and leads with readiness,
maturity and exposure for everything showing, then the same three by
project (with several showing, each read from `/status?for=project:<id>`),
by area and by persona, then the steps, then exposure: gaps and open
decisions by verdict, how many break a claim, and the riskiest few. What a
figure is made of is counted, never listed. Findings that fail the check
are called out under its header, only when there are any.
It's the overview capability's view; the problem-first home that capability
now asks for is its gap. It's also where every step for the whole product
is listed, drawn by `ui/src/components/steps/Steps.tsx` as on every doc
page's Steps tab.
