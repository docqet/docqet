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
It's the overview capability's view; the problem-first home that capability
now asks for is its gap. It's also where every step for the whole product
is listed, drawn by `ui/src/components/steps/Steps.tsx` as on every doc
page's Steps tab.
