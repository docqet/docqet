# Indexing

_How a project's docs and annotations become its state, and how its findings
are found. Part of [how `docqet` is built](README.md)._

**Code:** `api/internal/index` (reading docs and annotations), `api/internal/check`
(findings a state shows), `api/internal/state` (the types), `api/internal/git` (the
files of the working tree or a commit).

```go
func Index(project fs.FS) (*state.State, error)
```

## Reading a project

- **It reads an `fs.FS` rooted at the project's folder**, the one with its
  `docqet.yaml`, and leaves out `.git`, `.docqet` and any folder with a
  `docqet.yaml` of its own, which is another project.
- **The working tree is the files git tracks or would**: `git ls-files
  --cached --others --exclude-standard`, so what `.gitignore` leaves out, such
  as `node_modules`, is never read. Outside a repository, it's every file.
- **A commit is its files as git has them**: `git ls-tree` names those in the
  project's folder, and one `git cat-file --batch` gives each as it's opened.
  So `apply` and `check --changed`, which indexes the merge base, index
  commits without checking them out, with the same code. Nothing is read of a
  file that's never opened, such as those of another project inside the folder,
  and only one file is held at a time.
- **`apply --from` indexes a folder once for commits that leave it the same.** `git
  ls-tree` gives an ID for what's in each file, and `git.FolderID` hashes them. Of
  another project's files inside the folder, only their names count, since only a
  link can depend on them. When it's the same as at the commit before, the state
  is too, so it's sent again rather than worked out again. Without `--from`,
  `apply` compares the folder at the server's last commit and at `HEAD` the same
  way, and sends nothing when it's the same and the same version of `docqet`
  indexed it, which is kept with each commit.
- **YAML is read with `go.yaml.in/yaml/v3`.** The standard library has no
  YAML, and this is the YAML organization's maintained continuation of
  `gopkg.in/yaml.v3`. Its nodes carry line numbers, which findings need to
  say `file:line`.
- **It's pure.** The commit and the time it was indexed are the caller's to
  set, so the same files always index to the same state.
- **Only the CLI indexes.** The server never reads a repository, so it never
  calls `index`.

## What it works out

- **Each doc's entry**, from its frontmatter, with its body trimmed of the
  blank lines around it, and every list `[]` rather than `null`.
- **Evidence and places.** An annotation is recorded as the lines of what
  it's on: the first line below it that isn't blank or another annotation,
  to the end of that line's block, which `blockEnd` works out from
  indentation, never the text, as the
  [annotation](../../docqet/concepts/annotation.md) concept says. Every file
  is scanned in path order, so evidence is ordered by file, then line.
- **What a rule's evidence is for.** A `scope:` in an annotation goes on the
  place, as `scope`, for the rules it names and nothing else. `derive` uses it
  for standings: evidence with none counts for everything that follows the
  rule. Both it and an area's `rules` are left out of a state when there are
  none, so one that uses neither is the same as before they existed.
- **Branch and source.** `source` is copied from `docqet.yaml`, whose
  templates `state.Source.Check` checks, as `check.Validate` does again on
  the server. The branch, like the commit, is the caller's: `index` and
  `apply` ask git for the branch checked out, `""` when HEAD is detached.
- **Reverse links.** A draft claims nothing, so it's left out of the
  capabilities that follow a rule or use a concept, though it still counts
  for its problems, personas and initiatives, and as following a rule for
  `unlinked-rule`. A capability solves the problems of its feature's
  claims that rely on it, worked out before anything else that needs them,
  and its personas are those of the problems it solves. A mechanism's capabilities are every capability the project
  declares but drafts, then each its components list. Each doc's gaps,
  tradeoffs and decisions are those whose `on` names it.
- **The summary**: how many of each there are.

The rubric isn't in a state. The `rubric` package embeds
`api/internal/rubric/rubric.yml`, as `ui` and `kit` embed theirs, and `check`,
`combine` and what reads them take it from there.

## Findings

Findings are made in two places, so the server can check a state the same
way the CLI does:

- **`check.Check` finds what a state shows on its own**: required fields,
  allowed values, links of the wrong type or to nothing, outcomes not in the
  rubric, duplicate IDs, unlinked rules, capabilities in two features, and
  a gap, tradeoff or decision `on` a doc its `kind` doesn't allow.
  Each is about a doc, its `subject`. `index` runs it on
  what it reads, and the server runs it again on every state it's sent.
- **`index` finds what only files show**: frontmatter that isn't YAML or never
  closes, a `docqet` type that isn't one, a field its type doesn't have
  (`fieldsOf`), a doc with no ID, an annotation naming nothing, a rule or
  concept written with a domain, and broken relative links. These have no
  `subject`, and say where they are with `file` and `line`.
- **Old forms are still read**, so `apply` can index old commits.
  A gap, tradeoff or decision embedded in a doc's `gaps`, `tradeoffs` or
  `decisions`, as docs once had, is read as the doc it becomes:
  `capability:x#key` as `gap:key`, its `kind` from the doc's type and `on`
  that doc, with an `invalid-frontmatter` finding saying to write it as a doc
  of its own. An annotation naming `capability:x#key` names `gap:key`, with
  an `invalid-annotation` finding.
- **`check.Validate` decides whether a state is one at all**: the format's
  version, a project, an ID for every entry. `apply` runs it before sending,
  and the server refuses a state that fails it. A state with findings in its
  docs is still a state.
- **The server keeps its own findings** (`check.Recheck`): it works them out
  again with `Check`, and keeps from what it's sent only the findings with
  no subject, which it can't see.

Every finding also carries its doc's `file`, beyond what the format lists, so
`docqet check` can say where to fix it.

## Checking it against the examples

Each example's `state.json` is written by hand to show what indexing should
produce. `docqet index --stdout` in an example, compared with that file field
by field, checks the indexer by hand, as a Prototype is checked. Hotel
Bookings matches exactly. Hotel Billing differs only where its hand-written
file is out of date, written before initiatives.

`docqet index` without `--stdout` writes over an example's hand-written
`state.json`, so compare with `--stdout`.
