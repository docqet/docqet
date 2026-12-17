# The guide

The guide is Docqet's own guidance on using Docqet. It covers what Docqet's
words mean, and how to decide what to write:

- whether something should be a doc at all, and which;
- how to write each of its fields;
- when to change or delete one.

People and agents read it, through `docqet guide`, the UI's Guide page and
popovers, and the agent kit, which points agents to the command.

## The guide isn't the format

The **format** is what a Docqet project is made of: its doc types, their
fields, their order, which are required, the values they allow, the
annotations, and what each means. Every project keeps to it, and
`docqet check` holds a project to it. It's defined by the concept docs in
[`docqet/concepts/`](../../../docqet/concepts/) and by the code that indexes and
checks a project, in [`api/internal/index`](../index/),
[`api/internal/check`](../check/) and [`api/internal/state`](../state/).

The **guide** is advice on using the format well. It isn't the authority on
the format, and it doesn't specify it:

- **It uses the format and never declares it.** Its doc types, fields and
  values are the format's. It says how to fill them in and how to choose
  between them, never what they are. Which fields a doc type has comes from
  `index.FieldsOf`, and the values a field allows come from `state`.
- **Nothing checks a project against it.** No doc refers to it, and a
  project that ignores its advice is still valid. A finding comes from the
  format, never from the guide.
- **Where the two disagree, the format is right**, and the guide is changed.
  A change to the format changes its concept docs, and then the guide if its
  advice no longer fits. A change to the guide alone never changes the
  format.
- **Its tests keep it in step with the format**, not the other way round.
  [`guide_test.go`](guide_test.go) fails when the guide names a doc type, a
  field or a value the format doesn't have, or leaves out a value a field
  allows. It also fails when a term's values differ from the code's, such
  as the verdicts or readiness bands.
- **It never repeats a number the code works out**, such as a level's score
  or a band's threshold. Whatever shows the guide shows those from the code.

The guide is built into `docqet`, the same for every project, so every
project reads the version of it its binary was built with. The
[stability rubric](../rubric/) is built in the same way, but it's part of
the format: `check` validates the outcomes a doc names against it.

## How it's laid out

[`content/`](content/) has one file per ID, named for it, such as `gap.yml`.
Each file has a `term`, what the word means, and, for a doc type, a group
of doc types or an annotation, a `doc`: its `choosing`, `writing` and
`revisiting`. An annotation's is its own alone, since it isn't a doc.
[`content/guide.yml`](content/guide.yml) holds the categories and what holds
for every doc, and its header says how every file is written.

[`guide.go`](guide.go) loads the files and resolves a doc's guidance across
its levels: every doc, the groups it's in, and its own.
[`api/internal/commands/guide.go`](../commands/guide.go) prints it, and
[`api/internal/handlers/http/guide.go`](../handlers/http/guide.go) serves it at
`GET /api/v1/guide`.

## Changing it

- **Source every statement.** Its content comes from the concept docs and
  the decisions people have made about using Docqet. Don't invent guidance.
  Where a source is silent, leave the step out, and ask.
- **Keep steps in order of what rules things out first.** Choosing is a
  flowchart: the first yes decides.
- Run `go test ./api/internal/guide/` and read the result with `docqet guide <id>`.
