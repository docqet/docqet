# Reads

_How every read, in the terminal, the server or the UI, is worked out the same
way. Part of [how `docqet` is built](README.md)._

Every read goes through one read service, whoever asks:

```text
handlers/http ───┐
commands: list,  ├──▶ read service ──▶ combine, derive
  show, status   ┘          │
                     a source of states
               ┌────────────┼─────────────┐
          server's store working tree    the server
          docqet serve   local reads     --remote
```

- **The read service takes its states from a source**, chosen where the app
  is wired: the server's store for `docqet serve`, the working tree, indexed
  in memory, for local reads, and the server's API for `--remote`.
- **The server's store keeps states it has read** in
  [a cache](storage.md#the-cache), so most reads fetch only which commit is each
  project's latest. States are shared between reads, so no read changes one.
- **So every reader shows the same thing.** `docqet list gaps` calls the same
  method the `GET /gaps` handler does. `docqet preview` sends the working tree to a
  local server as `apply` sends a commit, so the UI can't tell them apart.
- **This is how [Where a read comes from](../../api/cmd/docqet/README.md#where-a-read-comes-from)
  is built.** The source flags choose the source. The computation after it is
  the same.
