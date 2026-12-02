---
docqet: concept
id: archetype
name: Archetype
description: >-
  A kind of thing components are, such as a CLI, a service, a web app or a
  job, as the project names its own kinds. Each component says which it is,
  so anyone can see what kinds of thing build each capability.
confused-with:
  - concept: "concept:component"
    summary: >-
      one part of the code. An archetype is the kind of part it is, shared by many.
  - concept: "concept:mechanism"
    summary: >-
      how something works across the whole project. An archetype says nothing about how; it names a kind.
  - term: "A type, kind or category"
    summary: >-
      words Docqet already uses for doc types, the rubric's kinds of software and finding kinds. An archetype is only ever a kind of component.
---

Docqet's own components are a [CLI](../archetypes/cli.md), a
[service](../archetypes/service.md), a [web app](../archetypes/web-app.md)
and a [library](../archetypes/library.md). A capability served by the server
and the UI is built by a service and a web app; one served only by a web app
has nothing behind it that other software, or an agent, can call.

- **The project names its archetypes.** Docqet defines none, and expects
  nothing of any one: what a job or a library is, and what's expected of
  every one, is the project's to say, in its body.
- **A component says which it is** with `is`. A part within a bigger
  [component](component.md) is that component's archetype unless it names its
  own.
- **What each builds is worked out**: its components, and the capabilities
  they serve. Each capability shows the archetypes of the components that
  serve it.
- **It's technical**, as components and mechanisms are, in the code's words,
  with no level, and no gaps or tradeoffs on it.
- **It's one across projects by ID**, so two projects that both have web apps
  can share one archetype.

## How it's written

An archetype is a doc whose `docqet` is `archetype`. Its frontmatter, in
order, is `docqet`, `id`, `name` and `description`. Its body, optional, says
what being one means here, such as what every one is expected to do.
[`web-app.md`](../archetypes/web-app.md):

```markdown
---
docqet: archetype
id: web-app
name: Web app
description: >-
  Pages people use in a browser, served by the server and reading everything
  through its API.
---

What it shows has to make sense to people who don't read code, in light and
dark, on a phone as well as a desk.
```
