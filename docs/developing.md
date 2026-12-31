# Developing docqet

```sh
cp compose.override.example.yml compose.override.yml   # publishes the server on localhost:8090
make build      # build and start the server in Docker
make run        # or run it on this machine, on localhost:8090 too, so one at a time
make examples   # load the examples into that server
make ui         # the UI's dev server, over that server's API
make preview    # see Docqet's own docs in the browser, on a server in Docker
make help       # everything else
```

Run `make check` before committing. [How `docqet` is built](architecture/)
explains the code.

## Viewing a project locally

To see Docqet's own docs in the browser, as you edit them:

```sh
make preview    # then open the link it prints, and run it again after each change
```

It builds and starts this checkout's server in Docker, on localhost:8090, and
sends it the working tree, uncommitted changes included, with
`docqet preview`. So it also shows a change that spans the command, the server
and the UI. After a change to only the docs there's nothing to build, so it
takes seconds. `make reload` does the same and loads the examples too.

`docqet preview` shows any project the same way, on any server on this
machine. It never writes `.docqet/state.json`, so it's safe on the examples:

```sh
go run ./api/cmd/docqet -C examples/hotel-bookings preview --port 8090
```

[Installing](installing.md#see-it-in-your-browser) covers it for other
projects, and [the command's README](../api/cmd/docqet/README.md#docqet-preview)
says what it does.

## Sending a project to a local server

Index and check a project, then send its state to a local server. The
examples are folders in this repository, so `apply` sends their state at each
commit of it:

```sh
go run ./api/cmd/docqet -C examples/hotel-bookings check          # its findings, exit 1 if any but advisory
go run ./api/cmd/docqet -C examples/hotel-bookings index --stdout # its state
make run                                                      # migrate, then serve on localhost:8090
DOCQET_SERVER=http://localhost:8090 go run ./api/cmd/docqet -C examples/hotel-bookings apply
curl localhost:8090/api/v1/products/hotel/projects/hotel-bookings/state   # the state the server keeps
```

> [!CAUTION]
> `docqet index` without `--stdout` writes over an example's hand-written
> `state.json`.

Docqet documents itself, so it can be sent to a local server too. `apply`
sends commits, so the server shows what's committed, while `docqet preview`
sends the working tree.

```sh
make ui-build   # the UI the server embeds
make run        # migrate, then serve on localhost:8090
make apply      # send Docqet's new commits; open http://localhost:8090
curl localhost:8090/api/v1/products/docqet/status   # its figures, as the API serves them
```

## Trying feedback

Feedback is off unless the server is started with
`FEATURE_FEEDBACK_ENABLED=true`, as `make run` does with its flag. `make run` also reads
[`packages/react/demo/config.yaml`](../packages/react/demo/config.yaml),
which lets the demo app in. Use only made-up data here: a server on your machine
has no sign-in.

```sh
make run                # the server, with feedback on
make examples           # the hotel projects the demo app belongs to
make feedback-samples   # some made-up feedback, to sort
make feedback-demo      # a made-up app to give more in, on localhost:5180
```

The team's side is at `/feedback`, in the UI from `make ui`, or from
`make ui-build` before `make run`. How to add it to an app is in
[the library's README](../packages/react/README.md#feedback).

That server drops the emails and errors' details the demo app sends, since it
keeps them only [where the team signs in](../docqet/rules/emails-and-errors-need-sign-in.md).
To see them in Docqet, [set up sign-in](authentication.md) and add
`collect: [email, error-details]` to the app in a copy of the demo's
configuration.

## Trying webhooks

A server on your machine can send [events](webhooks.md) to a receiver there too. Add
one to a copy of the demo's configuration, outside the repository, with a secret
made as [Webhooks](webhooks.md#set-one-up) says:

```yaml
webhooks:
  local:
    url: http://localhost:9000/
    secrets: ["whsec_…"]
    events: [feedback.received]
```

Start the server with that file as `--config`, and anything that prints the
requests it gets on port 9000, then run `make feedback-samples`.

## Trying updates

Updates are a prototype, off unless the server is started with
`FEATURE_UPDATES_ENABLED=true`, as `make run` does with its flag. They use the same demo app and the same configuration as
feedback. Use only made-up data.

```sh
make updates-samples    # some made-up updates, after make feedback-samples so one answers feedback
make feedback-demo      # started after them, so its button beside the bill finds its update
```

The team's side is at `/updates`, and `docqet updates` is the same from a
terminal. How to add them to an app is in
[the library's README](../packages/react/README.md#whats-new).

## Trying stability marks

The same demo app marks its parts with the levels the
[hotel bookings example](../examples/hotel-bookings/)'s docs declare. It runs your
installed `docqet` to read them, so `make install` first. Change a capability's
`stability` there, start `make feedback-demo` again, and its mark follows. How to
add them to an app is in
[the library's README](../packages/react/README.md#stability).

## Configuration

`docqet serve` and `docqet migrate` read these, each also a flag:

| Variable                   | Flag                         | Default          | What it does |
| -------------------------- | ---------------------------- | ---------------- | --- |
| `PORT`                     | `--port`                     | `8080`           | The port `serve` listens on |
| `LOG_LEVEL`                | `--log-level`                | `info`           | The lowest level logged: debug, info, warn, error |
| `LOG_FORMAT`               | `--log-format`               | `json`           | `json` for log pipelines, `text` for reading |
| `DATABASE_PROVIDER`        | `--database-provider`        | `sqlite`         | Where the server keeps its data: `sqlite`, `turso` or `postgres` |
| `DATABASE_PATH`            | `--database`                 | `data/docqet.db` | The server's SQLite database |
| `DATABASE_URL`             | `--database-url`             |                  | The server's Turso or Postgres database, `libsql://<host>` or `postgres://<user>:<password>@<host>/<database>` |
| `DATABASE_AUTH_TOKEN`      | `--database-auth-token`      |                  | A token for the Turso database |
| `CACHE_PROVIDER`           | `--cache-provider`           | `memory`         | What keeps the states `serve` has read: `memory`, or `noop` to keep none |
| `CACHE_MEMORY_MAX_STATES`  | `--cache-memory-max-states`  | `64`             | The most states `memory` keeps. Set it above the number of projects on the server |
| `MIGRATE`                  | `--migrate`                  | `false`          | `serve` migrates the database before it starts |
| `FEATURE_FEEDBACK_ENABLED` | `--feature-feedback-enabled` | `false`          | `serve` takes feedback, a prototype |
| `FEATURE_UPDATES_ENABLED`  | `--feature-updates-enabled`  | `false`          | `serve` keeps updates, a prototype |
| `FEATURE_ASSISTANTS_ENABLED` | `--feature-assistants-enabled` | `false`      | People can connect Claude or ChatGPT to `serve`: see [Connecting an AI assistant](connecting-an-assistant.md) |
| `STORAGE_PROVIDER`         | `--storage-provider`         | `local`          | Where `serve` keeps uploaded files: `local`, `s3` or `memory` |
| `STORAGE_LOCAL_DIR`        | `--storage-local-dir`        | `data/objects`   | The directory `local` keeps them in |
| `S3_ENDPOINT`              | `--s3-endpoint`              |                  | The S3-compatible service's URL. Unset, it's Amazon S3's own |
| `S3_REGION`                | `--s3-region`                | `us-east-1`      | The bucket's region |
| `S3_BUCKET`                | `--s3-bucket`                |                  | The bucket, already there and private. Required with `s3` |
| `S3_ACCESS_KEY_ID`         | `--s3-access-key-id`         |                  | The access key's ID. Required with `s3` |
| `S3_SECRET_ACCESS_KEY`     | `--s3-secret-access-key`     |                  | The access key's secret. Required with `s3` |
| `S3_USE_PATH_STYLE`        | `--s3-use-path-style`        | `false`          | Name the bucket in the path, as MinIO needs |
| `PUBLIC_URL`               | `--public-url`               |                  | The server's address as people reach it. [Webhooks](webhooks.md) link to feedback and its files at it, and [sign-in](authentication.md#2-configure-the-server) needs it |
| `CONFIG_FILE`              | `--config`                   |                  | `serve`'s configuration file, such as `/etc/docqet/config.yaml` |

The features', files' and cache's settings, `FEATURE_`, `STORAGE_`, `S3_` and
`CACHE_`, can be in the configuration file too. A flag wins over a variable, and a variable over
the file. Set a secret by its variable, never its flag, which others on the
machine can see.

Setting up Postgres is in [Storage](architecture/storage.md#postgres).

What goes in the file is in
[Server configuration](../docqet/concepts/server-configuration.md).

`docqet serve` signs people and tools in once `OIDC_ISSUER` is set, with the
settings in [Setting up authentication](authentication.md#2-configure-the-server).
Leave them unset locally: the server is then open, and logs a warning saying
so, and nothing needs `docqet login`.

`docqet apply` sends to the server named by `--server`, then
`DOCQET_SERVER`, then `server:` in the project's `docqet.yaml`, with the
token in `DOCQET_TOKEN` or from `docqet login`, if it has one. One in
`DOCQET_TOKEN` isn't sent to a server only `docqet.yaml` names.

`go build` embeds the UI from `ui/dist`, so run `make ui-build` first to
serve the real UI. Docker always builds it.

`make test-integration` runs the integration tests: it starts
`compose.yml`'s `libsql` service, a local Turso server, and its `postgres`
service, and runs `go test -tags integration ./...` against them.

`make test-acceptance` runs the acceptance tests, the Gherkin in
`api/tests/acceptance/features/`, with godog: each `Rule:` is marked with the rule
doc it verifies.

`make test-e2e` runs the end-to-end tests in `api/tests/e2e/`: the built `docqet`
command on the examples, then Playwright through `docqet serve`, with the
hotel-bookings example sent by `docqet preview`, one API endpoint's happy path a test. None of them
opens a page, so they need neither the built UI nor a browser. Neither
writes over the examples' states, whose `.docqet/state.json` files are written by hand.
