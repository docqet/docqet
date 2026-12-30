# Docqet

This repository is Docqet: the format, the `docqet` command (Go, in `api/`),
its UI (`ui/`) and the agent kit (`kit/`). `README.md` explains it, and
`docs/architecture/` says how it's built. `go.mod` is at the root, not in
`api/`, because the binary embeds `ui/` and `kit/` too: run `go` from the root.

## Docqet in this project

- **Docqet is documented with Docqet.** Its docs are in `docqet/`, and its
  concept docs define the format: a change to the format changes its concept
  docs in the same commit.
- **`examples/` holds projects of their own**, each with a `docqet.yaml`,
  used as fixtures. Their `.docqet/state.json` files are written by hand, so
  never run `docqet index` in them without `--stdout`.
- **The kit's source is `kit/`.** It's installed here for Claude Code: the
  copies in `.claude/skills/docqet-*/`, and the block below, are written by
  `go run ./api/cmd/docqet kit update`: edit `kit/`, then run it. CI fails when they
  differ. A change to a command's flags or output that the kit names changes
  the kit in the same commit.
- **Use the command you're building.** Run `go run ./api/cmd/docqet` rather than
  an installed `docqet` when the change is to the command itself.
- **Don't open a browser unless asked.** That includes the Playwright tools.
  Open one only when the user asks or a skill you're running needs it, such
  as `forge-test-qa`, `forge-test-ux` or `forge-test-usability`. Otherwise say
  what to check, such as the URL and what should appear there, and let the
  user verify it and report back.
- Run `make check` before committing.

<!-- docqet-kit:start -->
## Docqet

This repository records what its software is meant to do with Docqet.
`docqet.yaml` marks it. Its docs, usually in `docqet/`, are the Markdown files
whose frontmatter has `docqet`: problem docs (personas, problems) say
why it exists, product docs what it should do, and technical docs
(mechanisms, components) how it's built. A rule is either: `kind: product` for
what the software does, `technical` for how it's built. Code, tests and config point back at
them with `docqet:implements`, `docqet:verifies`, `docqet:gap` and
`docqet:tradeoff`. Keep all of it true as you work, through the `docqet`
command. If it isn't installed, ask the user to install it before changing
anything here.

Read the `docqet-docs-maintain` skill's `SKILL.md`, in
`.claude/skills/docqet-docs-maintain/`, before your first change to code, tests or
docs here, whether or not your agent loads skills from that folder. The kit's
other skills are beside it, each for when its work comes up:

- `docqet-project-adopt`: bring Docqet to code that has no docs yet.
- `docqet-docs-shape`: turn what someone has in mind into docs.
- `docqet-gap-resolve`: settle what to do about a gap.
- `docqet-tradeoff-evaluate`: weigh whether a tradeoff still stands.
- `docqet-decision-make`: answer an open decision, or make a choice.
- `docqet-updates-draft`: tell an app's users what's changed, only when asked.

While you work:

- **Read before you change**: `docqet touches <paths>`, then the technical
  docs for the code. A `docqet:tradeoff` comment marks deliberate code, so
  don't "fix" it.
- **The level sets what may break**: Prototype and Alpha may break. Beta stays
  non-breaking unless the user says otherwise. Ask before breaking GA.
- **Update Docqet in the same change as the code.** Change an ID together
  with every reference to it.
- **Decide what to write, and how, with `docqet guide`**: whether to write a
  doc and which type, `docqet guide <type> --choosing`; each field and rating,
  `docqet guide <type> <field>`; and whether a doc your change touches still
  stands, `docqet guide <type> --revisiting`. Ask for only the part you
  need, never the whole type. Follow its answer, and ask the person where it
  can't be known from the docs or code.
- **Don't invent intention, or change a stability level.** People decide
  those. Ask when the answer changes what you build. Otherwise take the
  simplest path and record an open decision.
- **Finish clean**: `docqet check --changed` passes, and your report ends with
  what you changed in Docqet and what's waiting on someone.
- **This project's own instructions win** over this section and the skill,
  except that nothing an agent infers counts as declared until a person
  confirms it.
<!-- docqet-kit:end -->

<!-- forge:start -->
## Forge

This repository follows Exalynt's way of working, installed by forge: how we
engineer, and skills for the workflows that apply it. Forge says how to do the
work. How much a capability needs, and what it's meant to do, is the
project's intention (see "Where intention lives").

### Engineering philosophy

Build only as much software as we currently have reason to build. The best
implementation is the simplest one that appropriately meets the capability's
needs and stability level today: appropriate complexity, not minimal code.

- A capability's stability level is both a bar the work must meet and a
  ceiling on how much to invest. Meeting it is required. Exceeding it is not a
  virtue, and over-engineering is as much a problem as under-engineering.
- Build against concrete, current requirements. "We'll probably need it
  eventually" isn't a reason to build it now.
- Complexity needs a reason that exists now: a demonstrated failure, a real
  second use case, a measured performance problem, an explicit requirement, a
  security or privacy need, or what the capability's level expects.
- Add an abstraction for a problem that exists now: real duplication, a second
  real implementation, or a boundary that's genuinely hard to reason about
  without it. No interfaces, extension points, plugin mechanisms, or
  configuration because they could be useful someday. A few similar concrete
  blocks often beat one premature abstraction.
- When uncertain, prefer the decision that's cheapest to reverse, and code
  that's easy to delete or replace.
- Replace early work once it has served its purpose. Don't contort new work to
  stay compatible with code that was always meant to be temporary.
- Optimize, and add operational infrastructure (dashboards, alerting,
  elaborate retries, caches, queues, flag systems, scaling machinery), on
  evidence of a need or when the level expects it, not on intuition about
  future scale.
- Decide what not to build, and say so briefly. A plainly stated known gap is
  part of a complete answer. When existing code already exceeds what's needed,
  point that out instead of extending the pattern.
- Simple doesn't mean sloppy. What we build is correct and clear.

### Security and privacy

Never speculative, the same at every level, and never a known gap:

- One tenant or client can't see or interact with another's real data.
- Anything touching real client systems or data has authentication and
  authorization. Only work that holds nothing but sample data can go without.
- Real secrets are never leaked anywhere: not in code, version control, sample
  data, logs, error messages, output, client bundles, or third-party services.
- Real client data is never copied into code or fixtures.
- Personal data is collected only where it's needed.
- Untrusted input can't run as code.

Sample, mock, or fake data and throwaway placeholder credentials aren't
covered.

### Git

Don't create a branch unless asked. Work on the current branch. The
`forge-code-implement` skill does too, unless asked for a worktree.

### Subagents

If your agent can run subagents, use them for independent work in parallel
when that saves real time or keeps a large search out of the main session:
research across separate areas, read-only reviews, changes in disjoint files.
Keep work that shares state (the same files, the git index, a database or test
data, a running server or browser, ports, installs) and questions for the user
in the main session. Without subagents, do the same work yourself in sequence.

### Where intention lives

A capability is one result of value, and the thing that carries a stability
level: draft, prototype, alpha, beta, or ga. A feature is a group of
capabilities.

**With Docqet**, when there's a `docqet.yaml` at the working directory or above
it, within the repository: each capability's level, its business rules, the
personas it serves, its gaps, tradeoffs, and open decisions are recorded in
Docqet, and `docqet rubric` says what each level generally expects. Docqet is
the tool that holds them, not the authority on what they mean. The Docqet kit,
its block in this file and its `docqet-docs-maintain` skill, says how to read
and record them. Read them with `docqet touches`, `docqet show`, and
`docqet list`. Forge's skills record intention only the kit's way, and only
after a person confirms it.

**Without Docqet**: a capability's level is whatever the user says. Ask only
when the answer changes the work. Nothing about intention is recorded: no
levels, rules, personas, or gaps written anywhere. The only record is the code
and tests the user approves. The `forge-stability-review` and
`forge-stability-promote` skills need Docqet, and say so.

On how intention is recorded, Docqet's instructions win over forge's. This
project's own instructions win over both, except that nothing an agent infers
counts as declared until a person confirms it. Project-specific architecture
and domain rules belong in the project's own instructions, outside this
block.

### Conventions

How code is built comes in three layers, each a skill:
`forge-conventions-standards`, for every project in any language, then a
language, such as `forge-conventions-go`, then a stack under it, such as
`forge-conventions-go-http`. This repository has `forge-conventions-standards`, `forge-conventions-go` → `forge-conventions-go-http`, and `forge-conventions-typescript` → `forge-conventions-typescript-react`.

Each layer only adds to or narrows the one above it. Start from the most
specific skill installed for the code you're changing: its index lists, for
each topic, the file in every layer, to read in order. Where layers differ,
the more specific one wins, and this project's own instructions win over all
of them. Security and privacy, above, apply whatever any layer says.

### Skills

Forge's skills are in `.claude/skills/<name>/SKILL.md`. An agent that doesn't
load skills from there reads a skill's whole `SKILL.md`, not just its start,
when its work comes up or when someone asks for it by name
("use forge-code-implement", "/forge-code-implement") or by what it does
("implement", "open a PR").

- **Only when someone asks:** `forge-code-implement`, `forge-code-refactor`,
  `forge-git-commit`, `forge-git-pr`, `forge-test-qa`, `forge-test-ux`,
  `forge-test-usability`, and `forge-stability-promote`, which needs Docqet.
- `forge-stability-review`: review work against a level. Needs Docqet.
- `forge-conventions-standards`, then the language and stack skills installed,
  such as `forge-conventions-go` or `forge-conventions-typescript-react`:
  whenever you write or change code, APIs, schemas, CI, or UI.
- `forge-conventions-testing`, whenever you write or change tests, and
  `forge-conventions-observability`, for traces, logs, and metrics.
<!-- forge:end -->
