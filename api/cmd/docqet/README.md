# The `docqet` command

_A draft of what we'll build. Every command here may change or be dropped.
Each is scaffolded in [`api/internal/commands`](../../internal/commands/) with the
flags drafted here, and the global `--json` and `-C`. Built so far, over the
working tree: what the [agent kit](../../../kit/) needs,
[`init`](#docqet-init), [`kit`](#docqet-kit), [`index`](#docqet-index),
[`check`](#docqet-check), [`touches`](#docqet-touches),
[`show`](#docqet-show), [`list`](#docqet-list), [`rubric`](#docqet-rubric) and
[`guide`](#docqet-guide); and
[`apply`](#docqet-apply), [`remove`](#docqet-remove),
[`serve`](#docqet-serve), the new `docqet migrate`,
which brings the server's database up to date before it serves,
[`login`](#docqet-login) and `logout`, [`preview`](#docqet-preview),
[`completion`](#docqet-completion), and [`feedback`](#docqet-feedback). Inside a project that
names its product, `show`, `list`, `touches` and `check` take
`--product`, reading the other projects from the server. No
read takes `--remote`, or `--product` outside a repository, yet. The rest answer
that they aren't built yet and exit 2._

One command for everything Docqet does with a repository: setting it up,
indexing and checking its docs, answering questions about it, and sending its
state and its test results to a Docqet server.
Engineers use it at the terminal and in hooks, agents use it while they work,
CI uses it on every push, and people without the repository use it to ask
the server.

It's a Go program, and the same binary is also the Docqet server and serves
the UI (see [Docqet's parts](../../../docs/parts.md)).
Everything Docqet works out is worked out in Go, once, so the command, the
server and the UI never disagree.

**Contents:** [Principles](#principles) · [Commands at a glance](#commands-at-a-glance) · [Where a read comes from](#where-a-read-comes-from) · [Setting up](#setting-up) · [Reading](#reading) · [Acting on the server](#acting-on-the-server) · [Serving](#serving) · [How clients use it](#how-clients-use-it) · [Conventions](#conventions) · [Left out for now](#left-out-for-now) · [Open questions](#open-questions)

## Principles

- **The repository owns intention, and the server owns what was observed.**
  Docs, levels, gaps and decisions are only ever declared in the repository.
  The server holds what happened at each commit sent: the state indexed from it,
  and test and QA results. The command never asks the server to change
  intention, and the server never reads a repository.
- **A read is the same wherever its states come from.** Listing gaps, showing
  a capability or working out readiness is one computation over some states.
  Which states, the working tree's, the server's, this project's
  or the whole product's, is chosen with flags on that command, never by
  something selected earlier. See [Where a read comes from](#where-a-read-comes-from).
- **It doesn't care where the repository is hosted.** It talks only to git
  and to the Docqet server over HTTP. It never calls GitHub's, GitLab's or
  anyone else's API. Posting a comment on a pull request is the CI's job, and
  the command gives it the text.
- **Everything local works without a server.** Indexing, checking and
  reading all work offline. A server adds the rest of the product.
- **It's written for agents as much as for people.** Every command takes
  `--json`, says what it's showing, prompts only in a terminal, and uses the
  same exit codes as every other (see [Conventions](#conventions)).

## Commands at a glance

Reads take the [source flags](#where-a-read-comes-from). Commands that act on
the server are separate, since they aren't reads.

| Command | What for | Kind |
| --- | --- | --- |
| [`docqet init`](#docqet-init) | Make a folder a Docqet project | Setting up |
| [`docqet kit`](#docqet-kit) | Install, update or remove the agent kit, for the agents the project uses | Setting up |
| [`docqet index`](#docqet-index) | Write the state for the working tree | Setting up |
| [`docqet completion`](#docqet-completion) | Print a shell completion script | Setting up |
| [`docqet check`](#docqet-check) | Report what's wrong in the docs and annotations | Read |
| [`docqet touches`](#docqet-touches) | What a set of files or a change is about | Read |
| [`docqet show`](#docqet-show) | One doc, with everything derived about it | Read |
| [`docqet list`](#docqet-list) | Docs, gaps, decisions or tradeoffs, filtered and ordered | Read |
| [`docqet status`](#docqet-status) | Maturity, readiness and its steps, at a glance, at Prototype | Read |
| [`docqet rubric`](#docqet-rubric) | What each stability level expects, or what a promotion needs | Read |
| [`docqet guide`](#docqet-guide) | What Docqet's words mean, and how to choose, write and revisit a doc | Read |
| [`docqet diff`](#docqet-diff) | How the docs changed between two commits, at Prototype | Read |
| [`docqet login`](#docqet-login) | Sign in to a server, as a person | Server |
| [`docqet token`](#docqet-token) | Let a tool act for you, and cut one off | Server |
| [`docqet preview`](#docqet-preview) | Show the working tree on a server running on this machine | Server |
| [`docqet apply`](#docqet-apply) | Send the main branch's last commit to the server | Server |
| [`docqet remove`](#docqet-remove) | Remove a project from the server, such as one that was renamed | Server |
| [`docqet results`](#docqet-results) | Send test or QA results for a commit | Server |
| [`docqet feedback`](#docqet-feedback) | View, add and sort what users and the team say, at Alpha | Server |
| [`docqet serve`](#docqet-serve) | Run the Docqet server | Serving |

## Where a read comes from

Every read is worked out from one or more projects' states. Two questions
decide which, each with its own flag, and every read takes both.

**When:** whose version of this project.

| Flag | Reads | Needs |
| --- | --- | --- |
| _(none)_ | The working tree, uncommitted changes included | The repository |
| `--remote` | The server's latest applied state for this project | The server |

**Which projects:** this one, or the whole product.

| Flag | Reads |
| --- | --- |
| _(none)_ | This project alone |
| `--product` | This project, combined with every other project in its product, as the server last applied them |
| `--product=<id>` | The same, naming the product. Outside a repository it's how to say which; inside one it must be the product `docqet.yaml` names |
| `--project=<id>` | Outside a repository, one project as the server has it |

`--product` means the whole product wherever it's used. Its ID is only ever
given after `=`, as git's `--color[=when]` is, since without one it's a switch:
`--product hotel` would read `hotel` as an argument, and says so.

So the same command answers different questions:

```sh
docqet list gaps                        # this project, as it is on my machine
docqet list gaps --remote               # this project, as the server has it
docqet list gaps --product             # my working tree, among the rest of the product
docqet list gaps --remote --product    # the whole product as the server has it: what the UI shows
```

- **Inside a repository, the working tree is the default**, since it's what
  engineers and agents want nearly every time.
- **Outside one, the server is the only source**, so `--remote` is implied,
  and `--product=<id>` or `--project=<id>` says which. Someone with no clone
  can still ask: `docqet list gaps --product=hotel`.
- **Nothing is selected and remembered.** No `docqet use server`, no current
  context. What a command reads is in the command, so an agent checking its
  own change can never be shown the server's state by something run earlier,
  and a script means the same thing every time it's run.
- **The other projects in `--product` always come from the server**, since
  their repositories aren't here. They're fetched when needed and kept in
  `.docqet/product/`, gitignored. When the server can't be reached, the
  copies kept there are used, and the output says how old they are.
- **Every read says what it's showing.** Its first line, such as
  `hotel-bookings · working tree (4f2c9e1 + uncommitted)` or
  `hotel product · hotel-bookings working tree (4f2c9e1 + uncommitted), with hotel-billing from the server`,
  and a `source` field in its JSON:

  ```json
  "source": {
    "when": "working-tree",
    "commit": "4f2c9e1",
    "uncommitted": true,
    "product": "hotel",
    "projects": [
      { "id": "hotel-bookings", "from": "working-tree" },
      { "id": "hotel-billing", "from": "server", "commit": "9b31d07", "indexedAt": "2026-11-18T16:20:00Z" }
    ]
  }
  ```

  Read from the kept copies, each project's `from` is `kept`, and `kept`
  says how old the oldest is, such as `"kept": "2h0m0s"`.
- **A technical doc of another project is named with its project.** A
  component, mechanism, gap or tradeoff's ID is its project's own, so with
  `--product` another project's is `component:hotel-billing/ledger`, and this
  project's own is shown, and can be asked for, as `component:ledger`.

## Setting up

### `docqet init`

Writes `docqet.yaml` in the current folder, making it a project: usually the
repository's root, or a package's folder in a repository with several. It
takes the project's ID and name, and the product it's part of, as flags, and
fails naming the flag it needs when one is missing. The project's ID only has
to be its own within its product, so `ui` is fine in each of several. It also adds `.docqet/`
to `.gitignore`. It doesn't write any docs: the kit's `docqet-project-adopt` skill
brings Docqet to existing code.

```sh
docqet init --id hotel-bookings --name "Hotel Bookings" --product hotel --product-name Hotel
```

### `docqet kit`

Manages the [agent kit](../../../kit/) in the project: installs it for the
agents the project uses, updates it, removes it, and checks it. The kit is
built into the binary, so it's always the one written for this version's
commands.

```sh
docqet kit                                  # what it's installed for, and whether it's this docqet's
docqet kit install                          # for most agents, through AGENTS.md: the default
docqet kit install --agent claude           # for Claude Code too, or alone on a fresh install
docqet kit remove --agent claude            # stop installing it for an agent
docqet kit remove                           # remove it entirely
docqet kit update                           # rewrite it for every agent it's installed for
docqet kit check                            # exit 1 if it isn't installed or isn't this version's, for CI
docqet kit agents                           # the agents it can be installed for
```

- **Each agent's files go where it reads them.** The kit's skills
  are each named `docqet-<category>-<action>`, such as
  `docqet-docs-maintain`. Every agent but Claude Code reads them from
  `.agents/skills/` and the block from `AGENTS.md`. Claude Code reads them
  from `.claude/skills/`, and
  the block from `CLAUDE.md`, which imports `AGENTS.md` when other agents use
  the kit too. Each skill folder is a real copy. The kit README lists every
  agent.
- **A lock records what it installed**, in `.agents/docqet.lock`, or
  `.claude/docqet.lock` when the kit is only for Claude Code: the agents'
  targets, and whether it added the `@AGENTS.md` line. So removing the kit
  takes out what it wrote, and nothing of the project's.
- **It owns its skill folders and its block, and nothing else.** It makes the
  skill folders match the kit exactly, and replaces only what's between the
  `<!-- docqet-kit:start -->` and `<!-- docqet-kit:end -->` markers. The
  rest of `AGENTS.md` and `CLAUDE.md` is the project's.
- **It reports each file** as `added`, `updated`, `removed` or `ok`.
- **It stops at what it can't safely change**, such as a start marker with no
  end, or a file where a skill folder should be, and exits 2 saying what to
  fix.

### `docqet index`

Reads the docs and annotations and writes the project's state, as the
[state](../../../docqet/concepts/state.md) concept describes. By default it indexes the
working tree, uncommitted changes included, into `.docqet/state.json`.

```sh
docqet index                  # working tree → .docqet/state.json
docqet index --stdout         # print it instead of writing it
```

[`apply`](#docqet-apply) indexes commits too, reading their files straight
from git without checking them out.

Reads index whatever they need first, so nobody has to remember to run this.
It's for tools that want the state file itself.

### `docqet completion`

Prints a script that completes commands and flags, for the shell named.
Sourcing it from the shell's startup turns completion on, as
[installing](../../../docs/installing.md#shell-completion) shows.

```sh
docqet completion bash        # or zsh, fish, pwsh
dqt completion zsh            # completes dqt rather than docqet
```

## Reading

Each of these takes the [source flags](#where-a-read-comes-from). The
examples show the ones each is most often used with.

### `docqet check`

Reports every [finding](../../../docqet/concepts/finding.md), with the file and line,
and exits 1 if there are any but advisory ones, such as a feature that
solves no problem yet. Agents run it with `--changed` before they finish, as
the kit tells them to.

```sh
docqet check                          # everything in the working tree
docqet check --changed                # only findings in files changed since the main branch
docqet check --changed --base v1.4    # changed since some other point
docqet check --product               # with the rest of the product
```

- **`--changed`** keeps hooks and agents focused on their own change in a
  repository that already has findings. The main branch is `origin/HEAD`
  unless `--base` says otherwise.
- **`--product`** settles what only the whole product can: it drops each
  `defined-elsewhere` whose doc another project declares and turns the rest
  into `unknown-id`, checks each contribution's `to`, reports a product doc
  declared in this project and another as `duplicate-id`, drops each
  `followed-elsewhere` whose rule another project's capability or area follows and
  turns the rest into `unlinked-rule`, and drops a `kept-by-nothing` or
  `solves-no-problem` another project settles. Without it, in a project
  that's part of a product, a link or annotation naming a product doc this
  project doesn't declare is an advisory `defined-elsewhere`, and a product
  rule none of its capabilities or areas follow an advisory `followed-elsewhere`:
  neither fails the check. With `--changed`, the
  main branch's findings are settled against the same other projects.

### `docqet touches`

Given files, or a change, lists what they're about: the capabilities, rules,
mechanisms and components their annotations name, the capabilities relying on
those components, and each capability's level, gaps, tradeoffs and open
decisions. It's the kit's "Find what the change touches" step as one call.
Each capability's level is its JSON's `stability`: one, from the project that
declares it. Evidence with a `scope:` shows it, and reaches only the
capabilities it's for, and a capability whose area follows rules for every
feature lists those too, as `area's rules`. An annotation naming a doc another
project declares is listed too, and `--product` adds that doc's level, gaps and decisions.

```sh
docqet touches src/booking/                  # files or folders
docqet touches --staged                      # what's staged
docqet touches --base origin/main            # everything the branch changes
docqet touches src/billing/ --product --json   # with capabilities other projects declare
```

```text
hotel-bookings · working tree (4f2c9e1 + uncommitted)

src/booking/availability.ts
  implements rule:no-double-booking@guest-stays
  implements component:bookings

component:bookings
  relied on by capability:room-booking (beta), capability:early-arrival (alpha)

capability:room-booking   Beta in Guest stays
  rules      no-double-booking, minimum-stay, same-day-turnover
  gaps       calendar-needs-a-mouse (blocking, certain, all)
  tradeoffs  one-room-per-booking
  decisions  none open
```

A change at Beta must not break anything, so an agent that sees this knows
what it has to keep before it plans. It's about files, so it reads the
working tree, and never `--remote` alone.

### `docqet show`

One doc, with its frontmatter, its links in both directions, its evidence,
its gaps scored by risk, and its body as written. A feature or an
initiative shows the concepts and entries its capabilities use.
Each place in its evidence
is its file and lines, such as `src/booking/stay.ts:11-24`, since a state
holds no code. With `--remote`, its evidence also shows the latest test and
QA results for what verifies it.

```sh
docqet show capability:room-booking
docqet show rule:no-double-booking@guest-stays --remote --json
docqet show gap:calendar-needs-a-mouse                       # a gap
```

### `docqet list`

Docs of one kind, or gaps, decisions or tradeoffs, with the same filters
the UI's views have. `--for none` lists the features or capabilities that
solve no problem, each capability with its level and how many places
implement and verify it: what keeping it costs, if nothing turns out to need
it. `list entries` says what kind of thing each entry is, what it's within, and
how many capabilities use it or anything within it.

```sh
docqet list capabilities --stability alpha
docqet list capabilities --for none
docqet list problems
docqet list rules --kind technical
docqet list gaps --initiative mvp --sort risk --product
docqet list gaps --for persona:front-desk-clerk --impact damaging,blocking
docqet list decisions --area guest-stays --remote
docqet list tradeoffs --on component:ledger
docqet list entries --is payment-method
docqet list entries --within math            # and within its parts
```

### `docqet status`

**Prototype.** The overview, in the terminal: readiness, with its three
parts in points (short of GA, outcomes unmet and what's at stake) and what
drags it most, then maturity and exposure, the same three for each part one
level below, the steps that would raise readiness most, how its gaps and open decisions spread across the verdicts, the
riskiest few, and, for the whole product, its findings. The parts are its
areas and personas, with each project first when there are several; a
project's areas; the features of an area, persona, problem or initiative; a feature's capabilities; and none for a capability. Each part
is least ready first, and its figures are of the capabilities it shares
with what `--for` names, worked out from those capabilities alone, so a
part reads the same here as it does on its own.

`--initiative` and `--for` narrow it as the UI does:
`--initiative any` and `--initiative none` show what's part of any
initiative, or of none, and several references in `--for`, comma-separated,
narrow it to what they share.

```sh
docqet status
docqet status --remote --product --initiative mvp
docqet status --for persona:front-desk-clerk --json
```

```text
hotel-bookings · working tree (4f2c9e1)

For area:guest-stays

Readiness     30% Partial: 46 short of GA, 1 unmet, 23 at stake
Drags most    46 short of GA: capability:group-bookings to GA gives back 12.0
Maturity      53% Promising
Exposure      66 tolerable
Capabilities  1 GA, 2 Beta, 1 Alpha, 1 Prototype, 1 Draft

By feature, least ready first
                        Readiness                 Maturity         Exposure         Capabilities
  feature:reservations  11% Unready, 25 at stake  36% Emerging     84 unacceptable  4
  feature:front-desk    59% Viable, 20 at stake   79% Established  51 tolerable     2

Steps, most first
  +10.1  Close gap:migrations-only-go-forward
  +5.5   Promote capability:check-in to GA
  +5.2   Close gap:late-cancellations-refunded-in-full
  and 5 more

Exposure
  Gaps       2 unacceptable, 1 tolerable, 1 acceptable
  Decisions  0 unacceptable, 0 tolerable, 0 acceptable, 5 unrated

Riskiest
  gap:late-cancellations-refunded-in-full  Late cancellations refunded in full  damaging, certain, all   risk 100 (unacceptable)
  gap:calendar-needs-a-mouse               Calendar needs a mouse               blocking, certain, all   risk 70 (unacceptable)
```

The example is cut short. It lists the ten biggest steps and the five
riskiest items, and says how many more steps there are; the UI lists them all. Like every read, it refuses
`--remote` and `--project` until they're built.

Maturity, readiness and risk are worked out by readers, not the indexer, so
the command is a reader too. It's the same Go code the server uses, and the UI
shows only what that code works out, so `docqet status` and the UI always
agree.

### `docqet rubric`

The [stability rubric](../../../docqet/concepts/rubric.md): what
each level expects of the work, quality by quality, with each outcome's
examples. It's part of the format, so it's built into the binary and is the
same for every project. Agents read it here, and `check` uses it to validate
every outcome named in `affects` and `meets`.

```sh
docqet rubric                                  # every quality, level and outcome
docqet rubric --level beta                     # everything Beta expects, including what it carries up, with examples
docqet rubric outcome:reliability/beta/data-kept   # one outcome, with its examples
docqet rubric --for capability:room-booking --to ga   # what promoting it needs
```

With `--for` and `--to`, it's the first step of promoting a capability: each
outcome the target level expects that the current one doesn't, and, for each,
what already affects or meets it, from the capability and the mechanisms and
components it relies on:

```text
hotel-bookings · working tree (4f2c9e1)

capability:room-booking   Beta → GA in Guest stays

outcome:reliability/ga/recovery        gap       gap:no-restore-drill (blocking, possible, all)
outcome:usability/ga/all-accessible    gap       gap:calendar-needs-a-mouse (blocking, certain, few)
outcome:efficiency/ga/speed-targets    open      decision:calendar-speed: "Does the calendar need to open in under a second?"
outcome:security/ga/traceable          met       mechanism:audit-log
outcome:compatibility/ga/stable-interface  —     nothing written says it isn't met: check it before promoting
```

The last kind isn't evidence. An outcome nothing affects counts as met once
the level changes, whether or not anyone looked, so look first.

Only `--for` reads the project, so only then does it take the
[source flags](#where-a-read-comes-from). It never changes a level: that's a
person's call, made in the capability's doc.

### `docqet guide`

Docqet's guide: what its words mean, and how to decide what to write. It's
Docqet's own, not part of the format, so it's built into the binary, the same
for every project, and reads nothing from one. It's in
[`api/internal/guide/content`](../../internal/guide/content/), one file for each
word, and `guide.yml` says how a file is written.

```sh
docqet guide                          # where choosing what to write starts, then every word with its summary
docqet guide --choosing               # only where choosing starts
docqet guide --term                   # only every word, with its summary
docqet guide gap                      # what a gap is, then choosing, writing and revisiting one
docqet guide gap --choosing           # only choosing
docqet guide gap --choosing --fields  # parts combine
docqet guide gap impact               # one field: how to write it, choose its value and revisit it
docqet guide gap impact --choosing    # only choosing its value
docqet guide impact/blocking          # one value of a word
```

| Flag | Shows |
| --- | --- |
| `--term` | What it means |
| `--choosing` | Whether it's this doc, something else, or nothing |
| `--writing` | Whose words to use, how docs link, each field, the body and which docs name it |
| `--fields` | Only its fields: how to write each, and choose its value |
| `--body` | Only what goes in its body |
| `--named-by` | Only which docs should name it once it's written |
| `--revisiting` | Whether it still stands, then each field |
| `--color=auto` | Styled in a terminal, unless `NO_COLOR` is set; `always` or `never` |

With none of the parts, it shows them all. With nothing named, only
`--choosing` and `--term` apply. Piped, as agents read it, it's
plain text, in the same words and layout.

Choosing is a list of questions asked in order. The first yes says where it
goes instead, sets a field's value or says what to do; every no means it's
the doc asked about:

```text
Gap  gap

── Choosing · is it a gap? ─────────────────────────────────────────────────────
   1. Does nothing say the software should do it: no capability, no rule
      it follows, nor its level?
      Yes → it's an open decision (docqet guide decision). Until something says
              it should, whether it should is unsettled.
   2. Has it been chosen not to, for something we value more?
      Yes → it's a tradeoff (docqet guide tradeoff)
  …
  Every no: it's a gap. Write it, choosing its fields as Writing says.
```

In a terminal, each part's heading, the step numbers, each yes and where it
leads are in colour, the reasons dimmed, and examples marked ✗ for what's
often written and ✓ for what to write instead.

Writing gathers the prose for every doc, for its kind and for its type, the
linking rule, then each field in the order it's written, the body, and which
docs should name it. Revisiting asks whether the doc still stands, then whether
each field does. A word that isn't a doc, such as readiness, has only its
meaning.

### `docqet diff`

**Prototype.** How the project's docs changed between two points, in
Docqet's words: docs added and removed, with a gap's or tradeoff's name and a
decision's question, capabilities changing level, evidence gained and lost,
and findings made and fixed. Each point is a commit, branch or tag, indexed
from git without checking anything out. `<from>` is the last commit when it's
left out, and `<to>` the working tree, or with `--staged`, what's staged.

```sh
docqet diff                         # the last commit against the working tree
docqet diff --staged                # the last commit against what's staged
docqet diff origin/main             # the main branch against the working tree
docqet diff v1.2.0 v1.3.0 --json    # one release against the next
```

```text
hotel-bookings · origin/main (4f2c9e1) → working tree

removed         decision:where-the-money-goes  Do refunds go back to the card the guest paid with?
added           rule:refund-to-original-card
added           gap:no-split-refunds           Refunds can't be split across cards
level           capability:refunds             Alpha → Beta
evidence added  rule:refund-to-original-card   verifies src/billing/refunds.test.ts
finding fixed   capability:refunds             broken-link: concept:card-refund doesn't exist
```

Something removed shows as removed, even when it became something else, such
as a decision answered by a rule: [trailers](../../../docqet/concepts/trailer.md)
aren't read yet. Evidence is compared by file, so an annotation that only
moved within its file hasn't changed. It reads git, never the server, so it
takes no [source flags](#where-a-read-comes-from).

## Acting on the server

The server holds each project's applied state after each push to its main
branch, each commit's test and QA results, and the product those projects
make up. These commands are how anything gets there. They aren't reads, so
they take no source flags.

### Signing in

Where the server is goes in `docqet.yaml`, since it's not a secret:

```yaml
server: https://docqet.example.com
```

`DOCQET_SERVER`, or `--server` on any command that talks to a server, says
where it is instead, such as outside a repository.

A server with no identity provider set up, such as one run locally, lets in
anyone who can reach it and never asks for a credential. Once one is, as
[OIDC authentication](../../../docqet/mechanisms/oidc-authentication.md) says, every
command that talks to it takes the first credential it finds, the same way on
a laptop and in CI, and none is ever written into the repository:

1. **`--token` or `DOCQET_TOKEN`**: a token, sent as it is. For a tool acting
   for you, it's one from [`docqet token create`](#docqet-token). In CI, a
   step mints the CI's own token into it, as
   [Sending states from CI](../../../docs/authentication.md#sending-states-from-ci)
   shows, with no secret stored. It's sent only to a server `--server` or
   `DOCQET_SERVER` names, never to one only `docqet.yaml` does, since a
   repository could name any server.
2. **The login for that server**, from `docqet login`.

Only `docqet login` and `docqet token create` ever open a browser. Any other command with no
credential, or a login that has run out, exits non-zero saying to run
`docqet login` or set `DOCQET_TOKEN`, so every command runs without a person
at the keyboard.

#### `docqet login`

Opens the server in a browser, which says what's being allowed and signs the
person in through the team's identity provider, and keeps the token it gives in
the user's config directory, outside every repository, one login for each
server. It lasts 90 days, or a day where the provider gives no refresh token.
`docqet logout` ends it at once.

```sh
docqet login
docqet login --server https://docqet.example.com
docqet logout
```

It prints the address it opens, for when no browser opens. Against a server
with no sign-in set up, it says there's nothing to sign in to, and succeeds.

#### `docqet token`

Lets a script or tool act for you, with a token of its own, and cuts one off.

```sh
docqet token create "nightly report"            # may only look, for 90 days
docqet token create "triage" --change --days 30 # may change feedback and updates too
docqet token list                               # your tools, and the machines you're signed in on
docqet token revoke 1a2b3c4d                    # by its ID, or the end of it
```

- **`create` opens a browser**, as `docqet login` does, and prints the token
  once. `--json` prints it as `token`, with what it was given.
- **It can't send states, remove a project, or list, make or revoke tokens**,
  whatever it's allowed, and lasts 365 days at most.
- **`list` and `revoke` need your own login**, not a tool's token.

### `docqet preview`

Shows the working tree, uncommitted changes included, on a Docqet server
running on this machine, so anyone can see their work the way the team's
server will show it. Start the server once, then run it after each change and
reload the page:

```sh
docker run -d --name docqet -p 127.0.0.1:8080:8080 -e MIGRATE=true ghcr.io/docqet/docqet

docqet preview               # at http://localhost:8080
docqet preview --port 8090   # on another port
```

- **It only sends to this machine.** It takes a port, never an address, and
  ignores `--server`, `DOCQET_SERVER` and the server in `docqet.yaml`, so work
  in progress can't reach the team's server by mistake. It sends no token
  either, so the server it sends to needs none.
- **What it sends takes the place of what was showing** for this project. The
  state is sent as `HEAD`'s, as of now, so it shows whatever was committed,
  amended or checked out before. `docqet apply` sends only commits, oldest
  first, and stops when history was rewritten, so it's no use for this.
- **A product's projects show together** once it's been run in each one.
- **Code is as it was last pushed.** The server holds none, so the UI reads it
  from the repository's host at `HEAD`, where lines can be off by what's
  changed since.

### `docqet apply`

Sends the main branch's last commit to the server:

1. Asks the server for the last commit it has for this project, and stops if
   that's `HEAD`, or if nothing in the project's folder has changed since.
2. Indexes `HEAD`, reading its files from git without checking it out.
3. Sends its state with its SHA, parents and commit time.

```sh
docqet apply                            # in CI, on the main branch
docqet apply --from 0a9f6b3             # every commit from this one on, oldest first
docqet apply --from 0a9f6b3 --replace   # re-index and replace, after a format change
docqet apply --dry-run                  # what would be sent
```

- **It's run on the main branch only.** CI decides when to run it: the
  command doesn't try to tell which branch is the main one. It prints the
  branch it sent from, or the commit of a detached `HEAD`, so a person who
  ran it from a laptop can see what they sent.
- **Sending a commit twice changes nothing,** so a retried CI job is
  harmless, and a job that was skipped is caught up by the next one.
- **A push that changes nothing in the project's folder sends nothing**, so in a
  repository of many projects, only those that changed are sent. The server's
  last commit for a project is then the last sent that changed it, not `HEAD`.
  An edit to the files of another project inside the folder doesn't count, but
  adding, moving or deleting one does, since a doc's link could lead to it.
- **After Docqet changes version**, each project is sent once more even if it
  hasn't changed, since another `docqet` may find more in the same files. It
  sends the server's last commit again, so that's still when the project last
  changed. Builds that don't know their version, as `go run` makes, are all
  `dev`, and count as the same one.
- **The commits between the server's last and `HEAD` aren't sent.** That's
  [a tradeoff](../../../docqet/tradeoffs/only-the-last-commit-is-sent.md).
  `--from` sends them, along the first-parent line, whenever they're wanted.
- **When the server's last commit isn't in the branch's history**, because
  main was rewritten, or `HEAD` is behind it, it stops and says so, rather than
  guessing. `--from` then says where to start.
- **A project is its ID and its product.** After either changes in
  `docqet.yaml`, the server has nothing for it yet, so the next apply sends
  `HEAD` alone. It stops at a commit from before the change, which was
  another project's. The old one stays until [`docqet remove`](#docqet-remove)
  takes it off.
- **What leaves the repository** is the state: every doc's frontmatter and
  body, and, for each annotation, its file and the lines of what it's on. No
  code, and nothing about who made each commit.

### `docqet remove`

Removes a project from the server, with every commit applied for it. It's for
a project that was retired, or whose ID or product changed in `docqet.yaml`:
the server shows the old one beside the new, and every doc both declare is a
`duplicate-id`, until the old one is removed.

```sh
docqet remove hotel/bookings         # what would be removed, and exit 2
docqet remove hotel/bookings --yes   # remove it
```

- **It names the product too**, since two products can each have a `ui`. A
  project that names no product is its own, as in `docqet/docqet`.
- **It removes nothing without `--yes`.** It says what it would remove, with
  the last commit applied, and exits 2.
- **Anyone who can `apply` can remove.** They can already replace what a
  project shows.
- **The repository can bring it back.** Nothing there changes, so run `apply`
  from a commit that still has the project, with `--from` for its history.
  Until CI stops applying it, or if an old job is run again, it comes back on
  its own.
- **It runs anywhere**, in a project or not, when `--server` or
  `DOCQET_SERVER` names the server. `--server http://localhost:8080` clears an
  old project from a [preview](#docqet-preview).

### `docqet results`

Sends results for a commit, `HEAD` unless `--commit` says otherwise. The
server keeps them as sent and matches them to Docqet when it shows them, so
a better matcher later works on old results too.

```sh
docqet results junit reports/*.xml               # automated tests
docqet results qa qa-run.json                     # a QA run
docqet results junit reports/*.xml --commit 9b1e004
```

- **Test results** are JUnit XML, which nearly every test runner can write.
  A test case is matched to evidence when its file is an annotated place's
  file, and its name is in the place's lines, read from the repository it's
  run in, since a state holds no code, such as
  `it("rejects a stay that ends the day it starts", () => {`. The match is
  rough on purpose. A rule's evidence then shows whether what verifies it
  passed at that commit.
- **QA results** name what they're about directly, so they need no matching:

  ```json
  {
    "name": "Busy-season QA, round 2",
    "url": "https://qa.example.com/runs/412",
    "results": [
      { "about": "capability:room-booking", "outcome": "passed" },
      { "about": "rule:minimum-stay@guest-stays", "outcome": "failed", "note": "Same-day stays accepted on mobile" }
    ]
  }
  ```

Results for a commit that's never applied are kept, and shown once it is.

### `docqet feedback`

Views, adds and sorts the [feedback](../../../docqet/concepts/feedback.md) the
server keeps for the project's product. It's at Alpha, and needs a server
started with `FEATURE_FEEDBACK_ENABLED=true`. Other commands that act on the server send what the
repository holds. This one also reads, since feedback is never in a repository.

```sh
docqet feedback list                              # all of it, newest first
docqet feedback list src/booking/                 # what's said about the docs that code is about
docqet feedback list --base origin/main --open    # or everything a branch changes
docqet feedback list --on capability:check-out --from users --type issue
docqet feedback show 6706ded6                     # in full, or a group's, all of it

docqet feedback add "The calendar hides same-day turnovers" --on capability:check-in
docqet feedback add --user clerk-12 "I can't split a bill"   # what a user told you
docqet feedback add --passed-on - < email.txt                # when you can't say which user

docqet feedback edit 6706ded6 --type issue --summary "Split bills" --on capability:check-out
docqet feedback group "Split a payment" 6706ded6 44a337a6
docqet feedback edit 0221be21 --group bba36566
docqet feedback close bba36566                    # a piece, or all of a group; reopen undoes it
```

- **Paths, `--staged` and `--base` work as they do in `touches`.** The docs are
  found in the working tree, then the server is asked what's said about them.
  `touches` itself never shows feedback, since it works with no server.
- **It's the team's own unless you say a user said it**, with `--user` or
  `--passed-on`. Only users are counted.
- **It's kept with `CLI` as its source, and who added it**, from their sign-in.
  A server with no sign-in can't say who.
- **An ID can be just its last 8 characters or more**, which is what `list`
  shows.
- **What people said is marked as a quote**, with anything a terminal would act
  on taken out, since anyone using an app can write it. `--json` has it as it
  was sent, escaped.
- **An error's details are shown, and a user's email never is**, only that they can
  be emailed. The UI has the address.
- **Pictures and documents aren't shown or added here.** `show` names those a
  piece has, and the UI opens them.

## Serving

### `docqet serve`

Runs the Docqet server: it takes applied states and results from `apply` and
`results`, answers `--remote` and `--product` reads, and serves the UI to the
people allowed to see each project. The UI is a web app that shows only what
`docqet` gives it through its API, and works nothing out itself. It never fetches, passes on or keeps a
project's code: the UI it serves reads the code a place is on straight from
the repository's host, in the reader's browser, through the `raw` template
in `docqet.yaml`.

```sh
docqet serve --config /etc/docqet/config.yaml
```

- **It keeps what it holds in SQLite**, in one file, so it runs with nothing
  else beside it, or in a Turso or Postgres database, so it keeps
  nothing on its own disk but uploaded files, which can go in a bucket.
- **It serves one client.** Each client gets a server of their own, so one
  never holds another's projects. Until sign-in is set up, it must only be
  reachable by that client's people, such as on a private network.
- **The image has the UI in it.** So does a binary built after
  `make ui-build`. One from `go install` serves only the API.
- **It's what the image runs** unless told to run another command. The image
  has no `git`, which `docqet apply` needs, so CI
  [installs `docqet`](../../../docs/authentication.md#sending-states-from-ci)
  instead.
- **It never reads a repository.** Everything it holds was sent to it.
- **`--feature-feedback-enabled` has it take feedback** from the apps its
  projects are, and **`--feature-updates-enabled` has it keep updates** for
  those apps to show. Each is off unless asked for, and updates are a prototype,
  for made-up data only.
- **`--feature-assistants-enabled` lets people connect an AI assistant**,
  Claude or ChatGPT, to act for them. What it reads goes to the company behind
  it, so it's off unless asked for, and it needs sign-in set up. See
  [Connecting an AI assistant](../../../docs/connecting-an-assistant.md).
- **`--storage-provider` says where uploaded files go**: a directory, or an
  S3-compatible bucket. Every setting is in
  [Developing](../../../docs/developing.md#configuration).
- **`--cache-provider` says what keeps the states it has read**, so pages load
  without reading them from the database again: its own memory, or nothing.
- **`--config` names its configuration file**, which says which apps can send
  feedback and show updates, and how much, and can turn those on. It's read when the server starts, and a mistake in it
  stops the server from starting. What goes in it is in
  [Server configuration](../../../docqet/concepts/server-configuration.md).

What its API looks like, whole states for the CLI and REST resources for the
UI, is planned in [How `docqet` is built](../../../docs/architecture/api.md).
How it's configured will be drafted once the commands that talk to it settle.

## How clients use it

### Bringing Docqet to a repository

```sh
docqet init --id hotel-bookings --name "Hotel Bookings" --product hotel
docqet kit install
# write the first docs, with an agent following the kit's docqet-project-adopt skill
docqet check
git add docqet.yaml docqet/ .agents/ .claude/ AGENTS.md CLAUDE.md .gitignore
git commit -m "Adopt Docqet"
```

### An agent making a change

The kit tells agents to do this. Each step is one command, and each reads the
working tree unless told otherwise, so the agent is always looking at its own
change.

```sh
docqet touches src/booking/ --json     # before planning: what this is about, and its level
# ... change the code, docs and annotations ...
docqet check --changed --json          # before finishing: anything broken
```

When it changes an ID, it changes every reference to it in the same change:
`docqet show` lists what names it, and `docqet check` reports anything left
behind.

### An engineer's pre-commit hook

```sh
#!/bin/sh
exec docqet check --changed --base HEAD
```

### CI, on any host

The same calls in any CI.

```sh
# On every pull request or merge request
docqet check --product

# On every push to the main branch
docqet apply
docqet results junit reports/*.xml
```

### Connecting an existing project to a server

Its commits are already in git, so its first apply can start at its first
commit with Docqet, and the server holds every commit from there.

```sh
export DOCQET_SERVER=https://docqet.example.com
export DOCQET_TOKEN=...        # an OIDC token from the CI; see Signing in
docqet apply --from "$(git log --format=%H --diff-filter=A -- docqet.yaml | tail -1)"
```

### Checking readiness before a release

```sh
docqet status --remote --product --initiative mvp
docqet list gaps --remote --product --initiative mvp --sort risk
```

### Asking without the repository

A product manager, or an agent working somewhere else, asks the server
directly. Outside a repository, `--remote` is implied.

```sh
export DOCQET_SERVER=https://docqet.example.com
docqet login
docqet status --product=hotel --for persona:front-desk-clerk
docqet list decisions --product=hotel --initiative mvp
```

## Conventions

- **`--json` on every command**, with one documented shape per command.
  With it, stdout is only JSON, even on failure, and an error is an `error`
  field.
- **Every read says what it's showing**, in its first line and in its JSON's
  `source`, as [Where a read comes from](#where-a-read-comes-from) describes.
- **Exit codes**: `0` when everything's fine, `1` when it found what it was
  asked to fail on, such as a finding in `check` or an out-of-date kit in
  `kit check`, and `2` when it couldn't run: bad usage, not in a project, or
  a server it couldn't reach or wasn't allowed into.
- **No prompts unless it's run in a terminal.** Anything it would ask, it
  takes as a flag, and without one it fails with exit 2 and says which flag.
- **`-C <dir>`** runs it in another directory, as git's does.
- **`dqt` is the same command**, a shorter name installed beside it. Run as
  `dqt`, its help and completion say `dqt`. Docs, scripts and the agent kit
  always say `docqet`.
- **It acts on one project**: the one whose `docqet.yaml` is nearest above
  the directory it's run in. In a repository with several projects, run it in
  each one's folder, or point `-C` at it.
- **References are written as everywhere else**: `<type>:<id>`, a gap,
  tradeoff or decision with `#<key>`.
- **Configuration** is `docqet.yaml` for the project, `DOCQET_TOKEN` and
  `DOCQET_SERVER` in the environment, and the user's config directory for a
  person's sign-in. Nothing secret is ever read from or written to the
  repository.

## Left out for now

What's left out on purpose is written down as tradeoffs in Docqet's own docs:
on the [Commands](../../../docqet/mechanisms/commands.md) mechanism, and on the
features it's about, such as
[Docs](../../../docqet/features/docs.md)
and [Sharing](../../../docqet/features/sharing.md).
How docs changed between two commits is a Prototype,
[`docqet diff`](#docqet-diff). The history of one doc, how things changed
over time, and renaming an ID with one command are planned for after the
[MVP](../../../docqet/initiatives/mvp.md), with nothing built: the rest of
[Changes](../../../docqet/capabilities/view-doc-changes.md), and the draft
capabilities [Renaming](../../../docqet/capabilities/rename-a-doc.md),
[Looking back](../../../docqet/capabilities/look-back.md) and
[Trends](../../../docqet/capabilities/view-trends.md).

## Open questions

Open questions are decisions in Docqet's own docs, on the capability each is
about, such as [Applying states](../../../docqet/capabilities/apply-states.md) and
[Test and QA results](../../../docqet/capabilities/send-test-results.md).
