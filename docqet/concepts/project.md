---
docqet: concept
id: project
name: Project
description: >-
  One piece of software that describes itself to Docqet, as part of a
  [software product](product.md): a folder marked by a `docqet.yaml`, with
  everything in it.
confused-with:
  - concept: "concept:product"
    summary: >-
      the projects that make up one product. A project is one source of state on it.
  - term: "Repository"
    summary: >-
      where the files are kept. A repository holds one project or more, and a project is in one repository.
  - concept: "concept:area"
    summary: >-
      a part of the product that groups features. A project can have features in several areas, and several projects in the same one.
---

The `docqet.yaml` gives the project's ID and name. It's where software is
defined, and usually implemented. Its docs say what the software can do and
the rules it follows, and its code and tests, when it has them, do it and
prove it. To Docqet, it's a source of [state](state.md): each project is
indexed on its own.

Hotel Bookings is a project: the hotel's booking app, where guests' stays are
booked, changed and checked in. Hotel Billing is another: the same hotel's
billing service, where guests' bills are kept and paid. They could be two
repositories, or two folders in one.

- **It's metadata, not a boundary.** It says where each part of the picture
  comes from, so you can see who said what and show only what some projects
  define. It doesn't decide what words mean, and it groups nothing for its
  own sake.
- **It isn't a repository.** A repository can hold one project, at its root,
  as each example does, or several, such as one per package of a monorepo,
  each in a folder with a `docqet.yaml` of its own, and needn't have one at
  its root. Every project in a repository is indexed at the same commits,
  each into a state of its own, written beside its `docqet.yaml`, and is
  shown, combined and sent to a server as it would be from a repository of
  its own.
- **Everything in its folder is its own**: every [doc](doc.md) and
  [annotation](annotation.md), except what's in a folder inside it with a
  `docqet.yaml` of its own, which is another project's, and what its
  [`.docqetignore`](#ignoring-files) leaves out.
- **It declares some of its product's docs, and links to the rest.** Each
  product doc is declared in one project, and the others link to it by ID
  without declaring it again. Hotel Bookings declares Guest stays and Front
  desk, and Hotel Billing has features in Guest stays, Billing and Finance.
  Both build check-out: Hotel Bookings declares it, and Hotel Billing writes
  a [contribution](contribution.md) saying its part, settling the bill.
  Its components, mechanisms, gaps and tradeoffs are its own, as
  [product](product.md#technical-docs-are-each-projects-own) says.
- **Moving docs between projects changes no product doc.** Giving a service a
  `docqet.yaml` of its own, or moving it to a repository of its own, makes a
  new project, but it creates, removes or renames no area, feature or
  capability.
- **It's part of one [software product](product.md)**: the end result of its
  projects working together, shown and combined as one. Hotel Bookings and
  Hotel Billing are both part of Hotel. A project that names no product is a
  product of its own.
- **It has no stability level.** It has a [maturity](maturity.md), worked
  out from its features, and a [readiness](readiness.md), from every
  capability it shows. Several projects shown together have both too, as if
  they were one project. Showing only some projects works out each feature's
  and area's from what those projects say.

## Config

[`docqet.yaml`](../../examples/hotel-bookings/docqet.yaml) marks the
folder it's in as a Docqet project, here the repository's root:

```yaml
project:
  id: hotel-bookings
  name: Hotel Bookings
product:
  id: hotel
  name: Hotel
```

- **`project`** says where each doc comes from.
  - **`id`** names the project within its product, so it's unique among the
    product's projects, and two products can each have a `ui`. It's lowercase,
    with hyphens, like a doc's ID. Changing it, or the product, makes it
    another project: a server keeps the old one's states apart.
  - **`name`** is what people see, named for the software, not for an area:
    Hotel Bookings, not Guest stays.
- **`product`**, optional, says which
  [software product](product.md) the project is part
  of, with its own `id` and `name`, as the product describes.
- **`source`**, optional, says where its files can be read, as
  [below](#where-its-files-can-be-read).

### Where its files can be read

A [state](state.md) says which file and lines each annotation is on, never
what's written there. `source` says where a reader can read them, as URL
templates, so it works with any host, self-hosted ones included:

```yaml
source:
  view: https://git.example.com/hotel/bookings/src/{commit}/{path}#L{line}-L{end}
  raw: https://git.example.com/hotel/bookings/raw/{commit}/{path}
```

- **`view`** is a page that shows a place, for a person to open: the UI
  links each place to it. It takes `{commit}`, `{path}`, `{line}` and
  `{end}`.
- **`raw`** is a file's bytes, at a commit. The UI a server serves fetches
  it in the reader's browser, straight from the host, to show a place's
  code, and never through the server, so the server never holds it. That
  works only where the host lets a browser read it from another site, as
  most do for public repositories. It takes `{commit}` and `{path}`.
- **`{path}` is from the project's folder**, as every `file` in its state
  is. A project in a subfolder of its repository writes the folder into
  both, such as `.../{commit}/services/billing/{path}`.
- **Both are optional**, and each is an `http` or `https` URL with `{path}`
  in it. Without `raw`, the UI shows a place's file and lines and its link.
  `docqet ui` reads the working tree instead, so it shows code with no
  `source` at all.

Its [state](state.md) starts with the same, the commit it describes, and a
summary:

```json
{
  "docqet": "0.10",
  "project": { "id": "hotel-bookings", "name": "Hotel Bookings" },
  "product": { "id": "hotel", "name": "Hotel" },
  "commit": "4f2c9e1",
  "summary": { "areas": 2, "features": 3 }
}
```

## What's in a repository

```text
docqet.yaml                              config: the project's ID and name
.docqetignore                            optional: files that aren't part of the project, in gitignore's syntax
docqet/                                  the docs, laid out as you like; this layout is recommended
├── areas/                               parts of the product, each grouping features
├── features/                            parts of what the product offers, each naming its area
├── capabilities/                        the only docs with a stability level, each naming its feature
├── rules/                               one rule per file, in folders of your own, such as by topic
├── concepts/                            what the product's words mean
├── personas/                            who the software serves
├── problems/                            the pain points they share
├── initiatives/                         bodies of work
├── mechanisms/                          how something works across the project
├── components/                          how one part of the code is built
├── gaps/                                what falls short, each naming the docs it's on
├── tradeoffs/                           what was chosen on purpose, each naming the docs it's on
└── decisions/                           open questions, each naming the docs it's on
<code and tests, anywhere>               docqet:implements, verifies, gap and tradeoff comments
.docqet/state.json                       written by `docqet index`, gitignored
```

**Nothing depends on where a doc is.** Each doc says what it is in its
frontmatter: its type in `docqet` and its ID (see [IDs](doc.md#ids)). A Markdown file is a Docqet doc when its frontmatter has
`docqet`, wherever it is in the project, and every other file is left alone.
The layout above starts at the project's folder, the one with its
`docqet.yaml`, less anything its [`.docqetignore`](#ignoring-files) leaves
out. Files can be renamed, moved and put in folders of the author's own, and
nothing breaks.

The layout above is what we recommend, and what the examples use. A
`docqet/` folder beside `docqet.yaml` keeps the docs together, and apart from
any other docs the project has. It has no dot because people write it.
`.docqet/`, with a dot, holds only what tools write. Within `docqet/`, a
folder per type makes each doc easy to find. Folders inside those, such as
one per topic of rules, mean nothing either. Group them
differently where that suits the project better.

In the examples, `.docqet/state.json` is checked in so you can read it. In a
real repository it's gitignored.

## Ignoring files

A `.docqetignore` beside `docqet.yaml` lists files and folders that aren't
part of the project, so nothing is read from them: no docs, and no
annotations. It's for files that mention Docqet without being about the
project, such as docs that show example annotations, which would otherwise
be read as the project's own evidence.

```gitignore
# Docs about the format, with example annotations about other projects.
/docs/format/
```

- **It's written in [gitignore's syntax](https://git-scm.com/docs/gitignore#_pattern_format)**:
  `#` comments, `*`, `?`, `[...]` and `**` globs, a leading or inner `/` to
  anchor a pattern to the project's folder, a trailing `/` to match only
  folders, and `!` to bring back what an earlier pattern left out. As in git,
  nothing in an ignored folder can be brought back.
- **Paths are relative to the project's folder**, and only the project's own
  `.docqetignore` is read, not one in a folder inside it.
- **It's read at each commit as it was then**, like every other file, so
  indexing an old commit leaves out what was ignored at that commit.
- **It adds to what's already left out**: what git ignores, and folders with
  a `docqet.yaml` of their own.
