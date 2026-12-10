---
docqet: component
id: problems-page
name: Problems pages
description: >-
  The problems list and each problem's page, `ui/src/pages/problems`: who
  has it, what any solution must keep to, and how ready what solves it is.
within: component:ui
serves: [capability:view-problems, capability:view-constraints]
---

It answers "how close is this problem to being solved dependably?" Every
figure on a problem's page counts only the capabilities that solve it,
whoever uses them, as a persona's page counts only those they use. One
that nothing addresses says so in place of its readiness.

What solves it is shown feature by feature, each with how it says it solves
the problem and the capabilities its answer relies on.
