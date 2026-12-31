# Storage

_How the server keeps what it's sent: repositories, SQLite, Turso and Postgres,
object storage for files, and keeping states small. Part of [how `docqet` is built](README.md)._

The server keeps what it's sent in SQLite, in Turso, which is SQLite over
the network, or in Postgres, behind repositories. The state
repository is built, storing each distinct state once by its hash. The results
repository is still to come.

**Code:** `api/internal/repositories` (each repository's interface in a file of
its own, and what they share in `shared.go`), `api/internal/repositories/sqlite` and
`api/internal/repositories/postgres` (each implementation, in a file of the same name), `api/internal/database`
(opening the database, and its migrations), `api/internal/services` (what to
store, and when).

## Repositories

The repositories follow these rules:

- **Repositories only persist.** They store and retrieve, with no logic and
  no decisions, and use common names: `Get`, `List`, `Upsert`, `Create`.
- **`List` takes a query struct** of filters, each applied only when set, and
  a page.
- **Their errors**, such as `ErrNotFound`, are declared beside their
  interfaces in `repositories`, and each implementation translates its
  driver's into them.
- **Each database has its own implementation**, sharing only the interfaces.
  `repositories/sqlite` and `repositories/postgres` have much the same SQL
  today, but each changes for its own database's reasons. `serve` picks one by
  the provider. A change to an interface or to what's stored is made in both.
- **Writes that belong together run in the service's transaction**, a unit of
  work carried on `ctx`. The repositories never decide on transactions.
- **SQL is written by hand**, with no ORM, and the schema is goose
  migrations embedded in the binary.

The server stores two things, each with its own lifecycle, so it has two
repositories, and a third is planned:

- **`StateRepository`** holds each state applied: its project and product,
  commit, parents, commit time, when it was applied, and the state. A state is
  never changed once it's written. Roughly: `Upsert`, `Get` a project's state
  at a commit, `GetLatest`, and `ListLatestCommits`, every
  project's latest.
- **A repository for test and QA results**, kept as they were sent, for a
  project's commit, including one not applied yet.
- **A repository for the changes** worked out as each state is applied,
  paginated in SQL. It's planned for after the
  [MVP](../../docqet/initiatives/mvp.md), with history, and nothing of it is
  built.

Beside them, `TokenRepository` holds
[the tokens the server issued](../../docqet/mechanisms/oidc-authentication.md#how-a-token-of-docqets-own-is-checked):
a hash of each, never the token, and the codes that are swapped for them.

How results and changes are modelled is still in flux, so these two are
placeholders, named for now by what they hold (see
[the open decision on them](../../docqet/decisions/results-and-changes.md)).

- **Resources never come from a repository.** Capabilities, gaps, readiness
  and the rest aren't stored: the read service works them out from states with
  `combine` and `derive`, then filters, sorts and pages through them in
  memory. `turn` never runs a query itself, so it pages through a list worked
  out in Go as readily as a table. A repository with `ListCapabilities` would
  move Docqet's logic into SQL, where the CLI couldn't use it.
- **Projects and products are the state repository's.** Nothing on the server
  declares them: they're each state's header. A repository of their own
  comes when projects have something of their own on the server.
- **A project is keyed by its product and its ID**, as `state.ProjectKey`,
  since two products can each have a `ui`. One that declares no product is
  kept under its own ID as its product, so it's never blank. A project whose
  ID or product changes is another project from then on, and the old one stays
  until someone [removes it](../../docqet/capabilities/remove-a-project.md).
- **Applying a state is one transaction**: the state, then its commit.
- **Removing a project is one transaction**: its commits, then every state no
  commit points at any more, since projects can share one.
- **Types live with what makes them.** An applied state, the state with its
  commit, parents and time, is what `apply` sends and what the server stores,
  so it's in `state`.
- **The read service doesn't depend on `StateRepository`.** It declares the
  small interface it needs, the latest states of a product, which the
  state repository satisfies on the server and the working tree satisfies on a
  laptop. The CLI has no repositories: the working tree and `.docqet/` are
  files.

## SQLite

- **SQLite is the default provider.** `DATABASE_PROVIDER`
  (`--database-provider`) names it, defaulting to `sqlite`. The others are
  `turso` (see [Turso](#turso)) and `postgres` (see [Postgres](#postgres)), and
  `serve` and `migrate` refuse any other value.
- **The driver is `modernc.org/sqlite`**, which is pure Go, so the image still
  builds with `CGO_ENABLED=0`.
- **`api/internal/database` opens it and keeps its schema up to date.** Its goose
  migrations are in `api/internal/database/migrations/`, `migrations/sqlite/`
  and `migrations/postgres/`, each numbered on its own.
- **Migrations run from an explicit command**, `docqet migrate`, not when
  the server starts. `docqet serve` refuses to start on a database that's
  behind, unless it's given `--migrate` (`MIGRATE=true`), which brings it up
  to date first. That's off by default and meant for local runs: `make run`
  passes it, and `compose.yml` sets it for the local stack.
- **The database is one file**, at `DATABASE_PATH`: `data/docqet.db` for a
  local run, ignored by git, and `/var/lib/docqet/docqet.db` on a volume in
  Compose.
- **Paginating in SQL uses `turn`'s store adapter.** It has no SQLite dialect,
  so if neither of its dialects renders SQLite's keyset queries correctly, we
  write one, as its `Dialect` interface allows.

- **Feedback is in tables of its own**, `feedback`, `feedback_groups` and
  `feedback_files`, since it's neither in a repository nor derived, so it can't
  be rebuilt by applying.
- **So are updates**, in `updates`, `releases` and `update_files`, for the
  [same reason](../../docqet/tradeoffs/updates-kept-on-the-server.md). An
  update's docs and answers are lists on it, never checked again once a doc or
  a piece of feedback is gone.
- **Uploaded files are in `objects`**, a record of each, which `feedback_files`
  and `update_files` point at by `object_id`. Their bytes are in
  [object storage](#object-storage).

## Object storage

- **`api/internal/storage` is the boundary**: a `Provider` keeps bytes under a
  key, and knows nothing else about them. Each is in a folder of its own, and
  only that folder uses its SDK. `serve` picks one by `STORAGE_PROVIDER`:

  | Provider | Keeps files in | For |
  | --- | --- | --- |
  | `local`, the default | A directory, `STORAGE_LOCAL_DIR` | One server whose disk is kept. Compose has it on the database's volume |
  | `s3` | Any S3-compatible bucket: Amazon S3, DigitalOcean Spaces, Cloudflare R2, MinIO | Several servers, or a disk that isn't kept, as with Turso or Postgres |
  | `memory` | The server's memory, until it stops | Tests |

- **`ObjectService` keeps the record of each file**, in the database, with the
  provider and key its bytes are under. Bytes are stored before the record and
  deleted before it, so a delete that fails can be tried again. A failure in
  between can leave bytes that nothing points at.
- **Each project's files have a prefix of their own**: a file's key is
  `<product>/<project>/objects/<id>`, so a bucket shows whose each is, and can
  have rules or usage reports by product. It isn't what keeps products apart:
  the server checks a file's record for that. The record has the whole key, so
  files stored before under `objects/<id>` are still read from there.
- **The bucket has to be there already, and be private.** Only the server reads
  it. Its access key needs to read, write and delete objects, and to list the
  bucket, which readiness checks.
- **Changing the provider moves nothing.** Files kept under the old one can't
  be read until they're copied to the new one, under the same keys.
- **All the settings** are in [Developing](../developing.md#configuration), and
  can be in the [configuration file](../../docqet/concepts/server-configuration.md#where-uploaded-files-are-kept)
  too.
- **The S3 provider's integration test** runs against `compose.yml`'s
  `ministack` service, with `make test-integration`.

## The cache

Every read works its answer out from whole states, and one page makes many
reads, so the server keeps the states it has read, and the answers it worked out
from them.

- **`api/internal/cache` is the boundary**: a `Provider` keeps states by their
  hash. Each is in a folder of its own, and `serve` picks one by
  `CACHE_PROVIDER`:

  | Provider | Keeps states in | For |
  | --- | --- | --- |
  | `memory`, the default | The server's memory, already parsed, until it stops | Any server. Several each keep their own |
  | `noop` | Nowhere | A server with little memory, or finding out whether the cache is behind a problem |

- **It never goes out of date.** What's under a hash never changes. Which commit
  is each project's latest isn't cached: `ListLatestCommits` asks the database on
  every read, in one query, so what's applied shows at once, from every server.
  It reads `latest_commits`, a row for each project, and never goes through every
  commit. `UpsertCommit` works that row out again from the project's commits, by
  index, each time one is applied.
- **`memory` keeps up to `CACHE_MEMORY_MAX_STATES`**, then forgets the one read
  longest ago. With fewer than there are projects, each read of them all would
  forget what the next one needs.
- **Reads share a cached state, so nothing changes one.** `combine` copies what
  it works on.
- **States that aren't cached are read in one query**, `ListStates`, and by one
  read at a time. After a restart, the first page makes many reads at once, and
  each needs every project's state: one loads them, and the rest wait for it.
- **Answers are kept until something is applied.** Working out a product's figures
  is most of what a read costs, so `KeepAnswers` keeps each answer about one, by
  its URL, compressed. Each read still asks for the latest commits, and
  `Revision` is a hash of them: when it differs, every answer kept is forgotten.
  So what's applied shows at once, here too.
- **Answers take 64 MB at most**, and then it starts over. All that one page reads
  of a product of 100 projects is under 2 MB. `noop` keeps none.
- **A removed project's state can stay in memory** until it's forgotten or the
  server stops, but nothing points at it, so nothing can read it.

## Turso

- **Turso is SQLite over the network**, so the server keeps nothing on its
  own disk and needs no volume, as long as any uploaded files are in a
  [bucket](#object-storage). `DATABASE_PROVIDER=turso`, with the database
  in `DATABASE_URL` (`libsql://<host>`) and a token for it in
  `DATABASE_AUTH_TOKEN`. Logs and `migrate` name its host, never the token.
- **The driver is `libsql-client-go`**, Turso's pure-Go one, over HTTP, so the
  image still builds with `CGO_ENABLED=0`. Turso marks it deprecated in favour
  of `go-libsql`, which needs cgo and whose bundled libraries current Go
  refuses to link until
  [tursodatabase/go-libsql#93](https://github.com/tursodatabase/go-libsql/issues/93)
  is fixed. Moving to it then is
  [a gap](../../docqet/gaps/turso-deprecated-driver.md).
- **Each statement outside a transaction gets a stream of its own.** Turso's
  server ends a stream after every such statement, and the driver doesn't
  open another, so `streamPerStatement` gives each a new driver connection. A
  transaction keeps one from `BEGIN` to its end. A ping runs `SELECT 1`, so
  startup and readiness reach the database and check the token.
- **It runs SQLite's migrations and repositories.** libSQL is SQLite's
  dialect, so goose runs `migrations/sqlite/` in its `turso` dialect, and
  the server uses `repositories/sqlite` unchanged. libSQL's server enforces
  foreign keys itself, so it needs no pragma.
- **Its integration test** runs against `compose.yml`'s `libsql` service,
  with `make test-integration`. That server keeps streams open, so
  `streamPerStatement` is tested against a fake driver that ends them, as
  Turso does.

## Postgres

- **For a team that already runs Postgres**, or wants more than one server on
  the same data. `DATABASE_PROVIDER=postgres`, with the database in
  `DATABASE_URL` (`postgres://<user>:<password>@<host>:5432/<database>`). Logs
  and `migrate` name its host and database, never the password.
- **The driver is `pgx`**, through `database/sql`. It's pure Go, so the image
  still builds with `CGO_ENABLED=0`. A server holds 10 connections at most.
- **Its schema uses Postgres's own types**: `TIMESTAMPTZ` for times, `JSONB`
  for lists, `BYTEA` for files. Postgres keeps times to the microsecond. IDs
  that are ordered by are in the `"C"` collation, so the order doesn't depend on
  the database's locale.
- **Units of work run one at a time**, across every server on the database, by
  an advisory lock each takes first. That's
  [a tradeoff](../../docqet/tradeoffs/postgres-writes-one-at-a-time.md).
- **Migrations take a lock of their own**, so servers that start together with
  `MIGRATE=true` don't migrate at once.
- **Text is kept without NUL characters**, which Postgres refuses. The services
  take them out, whatever the database.

Setting one up:

- **The user in the URL needs to be able to create tables** in the database.
- **Add `sslmode=verify-full` when it's reached over a network.** Without an
  `sslmode`, the driver carries on unencrypted when the server has no TLS.
- **Run `docqet migrate` on a direct connection**, not through a pooler in
  transaction mode, such as PgBouncer's: the migrations' lock belongs to a
  session.
- **Nothing moves data between providers.** `docqet apply` sends a project's
  states to the new database, but feedback and updates stay in the old one.
- **With several servers, each counts on its own** how much feedback an address
  has sent, since that's kept in memory.

Its integration tests run against `compose.yml`'s `postgres` service, with
`make test-integration`, each in a database of its own.

## Keeping states small

A whole state for every commit applied adds up, and most change little or
nothing in the docs. `apply` sends
[only the last commit of each push](../../docqet/tradeoffs/only-the-last-commit-is-sent.md).

- **Each distinct state is stored once, by its hash**, and each commit points
  at the hash. A commit that changes nothing in the docs stores nothing new.
- **What's particular to a commit isn't in what's hashed.** The commit a state
  was indexed at belongs to the commit's row, not the stored state, or no two
  states would ever be the same.

- **States are stored gzipped**, with the standard library's `compress/gzip`.
  The hash is of the JSON, not of what's stored. States stored before this are
  plain JSON, and are read as they are: gzip starts with bytes JSON never does.
- **The rubric isn't in them.** It's the same for every project, so it's only in
  `docqet`. States stored before this have one, which is ignored.

If that isn't enough, the next step is to **store a state's parts by their
hashes**, as git stores files in trees: each doc's entry once by its hash, and a
state as the list of them. Most commits change one or two docs, so most of
each state is already stored. It also catches what whole-state hashing
misses: a code change that only moves or grows an annotated block changes the state,
but only that doc's entry. Reading a state means putting it back together,
so it costs more to read.

Storing each state as a delta from the one before, as git's pack files do, is
left out: reading a state would mean replaying its chain.
