# The server's API

_The endpoints the CLI sends and reads whole states through, and the resources
the UI reads. Part of [how `docqet` is built](README.md)._

The server has two kinds of callers, so it has two kinds of endpoint. AI
assistants are a third, and have [tools](#tools-for-assistants) over the same
resources the UI reads.

## Whole states, for the CLI

A state is the unit the CLI sends and receives: one project, at one commit.

```text
PUT /api/v1/products/{product}/projects/{project}/commits/{sha}           apply: the state, its parents and commit time
PUT /api/v1/products/{product}/projects/{project}/commits/{sha}/results   results: JUnit or QA
GET /api/v1/products/{product}/projects/{project}                         the project, with its latest commit, where apply starts from
DELETE /api/v1/products/{product}/projects/{project}                      remove: the project, with every commit applied for it
GET /api/v1/products/{product}/projects/{project}/state                   the latest applied state, whole
GET /api/v1/products/{product}/projects/{project}/commits/{sha}           a commit, without its state, so apply can skip one already sent
```

All but results are built.

- **A project is named within its product**, since its ID is its own only
  there: two products can each have a `ui`. A project that declares no product
  is a product of its own, so its path has its ID twice, as in
  `/products/docqet/projects/docqet`. A state sent to another project's path,
  or another product's, is refused with `400`.
- **`PUT` because sending a commit twice changes nothing**, as `apply` needs,
  and `apply --replace` replaces it: `201` for a commit new to the server,
  `200` for one it had.
- **`DELETE` takes a project off the server**, for `docqet remove`, with
  `204`, or `404` when there's nothing to remove. Anyone let in can, as anyone
  let in can already replace what a project shows.
- **The server checks every state it's sent** with the CLI's own check. It
  refuses one that isn't a state with `400`, and stores the findings it makes
  itself, as [Indexing](indexing.md#findings) describes.
- **The CLI reads whole states** too, for `--product`: it combines the working
  tree with the other projects' states itself, and keeps them in
  `.docqet/product/`. These are its endpoints, not the UI's.

## Resources, for the UI

The UI, and any other tool or agent, reads REST resources: never a state file.

```text
GET /api/v1/version
GET /api/v1/guide
GET /api/v1/products
GET /api/v1/products/{product}
GET /api/v1/products/{product}/status?initiative=mvp&for=persona:front-desk-clerk
GET /api/v1/products/{product}/projects
GET /api/v1/products/{product}/rubric
GET /api/v1/products/{product}/capabilities?stability=beta&initiative=mvp
GET /api/v1/products/{product}/capabilities/{id}
GET /api/v1/products/{product}/rules/{id}
GET /api/v1/products/{product}/concepts/{id}
GET /api/v1/products/{product}/entries/{id}
GET /api/v1/products/{product}/gaps?sort=risk&impact=blocking,damaging
GET /api/v1/products/{product}/gaps/{id}
GET /api/v1/products/{product}/gaps/{project}/{id}
GET /api/v1/products/{product}/components/{project}/{id}, mechanisms, tradeoffs: the same
GET /api/v1/products/{product}/search?q=refund
GET /api/v1/products/{product}/areas, features, personas, problems,
    initiatives, rules, concepts, entries, mechanisms, components, archetypes, decisions, tradeoffs,
    findings, and each one by ID
```

All are built, in `api/internal/handlers/http`'s `ProductsHandler`,
over the read service. `api/internal/handlers/http/resources.go` lists every
route and resource.

- **Resources are the product's, not a project's.** What anyone sees is the
  combined product: a feature can be built by two projects, each product doc
  is declared by one of them, and findings only the product can settle, such
  as a doc declared twice, appear across them. A project is a resource of its
  own, saying what it contributed and the last commit applied.
- **The guide isn't a product's.** `/guide` is Docqet's own guide, built
  into the binary, the same for every product and unchanged while the server
  runs, so the UI reads it once when it starts. It's guidance on using the
  format, never the format: [`api/internal/guide`](../../api/internal/guide/README.md)
  says how the two differ.
- **They carry what's derived.** A capability comes with its maturity,
  readiness and gaps scored by risk, worked out by `derive`, so the UI works
  nothing out.
- **Filters are the CLI's flags.** `?initiative=`, `?for=`, `?sort=` and the
  rest mean what `docqet list`'s `--initiative`, `--for` and `--sort` mean,
  since both call the read service. `?project=a,b` shows only some of a
  product's projects, as `--project` does.
- **Search is an endpoint of its own**, since the UI searches every doc's
  name, description and body, gaps, tradeoffs and decisions included, and a
  reader shouldn't page through every doc to do it.
- **References become paths.** `gap:calendar-needs-a-mouse` is
  `/gaps/calendar-needs-a-mouse`, as `capability:room-booking` is
  `/capabilities/room-booking`. A gap, tradeoff or decision is a doc like any
  other, so it isn't nested under the docs it's on: it can be on several.
- **IDs are plain, and mixed lists hold references.** A resource's own `id`
  and a list of one type, such as a capability's `gaps`, are plain IDs. A
  list that can hold several types, such as a gap's `on` and `affects`, holds
  references, so `on: ["capability:room-booking"]`.
- **A technical doc's ID carries its project in a product.** A component's,
  mechanism's, gap's or tradeoff's ID is its project's own, so in a product
  of several projects the API names it `<project>/<id>`, as in
  `component:hotel-billing/ledger`, everywhere, and its path is
  `/components/hotel-billing/ledger`. A project of no product keeps plain
  IDs and `/{id}` paths.

## Feedback, from apps and for the team

_[Feedback](../../docqet/features/feedback.md) is there only on a server
started with `FEATURE_FEEDBACK_ENABLED=true`._

```text
POST  /api/v1/products/{product}/projects/{project}/feedback    give: what a user said, and any files, as a form
GET   /api/v1/products/{product}/feedback                       everything said, newest first
POST  /api/v1/products/{product}/feedback                       add, as the team: their own, or what a user told them
PATCH /api/v1/products/{product}/feedback/{id}                  sort: its type, summary, docs, group, and whether it's closed
DELETE /api/v1/products/{product}/feedback/{id}                 delete, for good, with its files
POST  /api/v1/products/{product}/feedback-groups                group two or more
PATCH /api/v1/products/{product}/feedback-groups/{id}           rename a group
```

- **Only giving it is open to other sites, and only to apps let in.** It takes
  no credentials, only the app's public key, as `?key=`, with the `Origin` the
  browser sends. Both are checked against the
  [server's configuration](../../docqet/concepts/server-configuration.md#apps-that-send-feedback)
  before the body is read, as is how much the address has sent. It answers with
  nothing but whether it was kept, or why not. The rest send no CORS headers, and take changes only
  as JSON, which a browser won't send across sites without them.
- **Everything but giving it is behind sign-in**, where there is one. The UI's
  changes carry its cookie, which counts only
  [from the server's own pages](../../docqet/mechanisms/oidc-authentication.md#what-a-request-carries).
- **A user's email is given only to the UI**, told by its cookie. A request with a
  token, from the command line, an assistant or a tool, gets only whether they
  can be emailed.
- **An email or an error's details are kept only from an app set up to collect
  them**, and left out of the rest, with a line in the log. The server doesn't
  start with one set up and no sign-in.
- **What's sent is never trusted.** The UI shows it only as text. Its files are
  [objects](#objects-the-files-people-upload).
- **The team adds it through a route of its own**, behind sign-in, with no app
  key. Who added it comes from their token, never from what they send.
- **The UI and the command count and group it**, unlike docs' figures, since
  none of it is derived from a state. They know to show feedback at all from `feedback` in
  `GET /version`.

## Webhooks

_At [Alpha](../../docqet/capabilities/send-events-to-other-tools.md), and off unless
the configuration file has some._

The server also makes requests of its own, to tell other tools of events. What it
sends, and how a receiver checks it, is in [Webhooks](../webhooks.md). It's built in
`api/internal/webhooks`:

- **A service tells the sender once what it did is stored**, never before, so
  there's no event for what was then rolled back. It doesn't wait for an answer.
- **Each webhook has a queue and a worker of its own**, in memory, so one that's
  slow doesn't hold up another. A queue holds 500 events, then drops new ones and
  logs each.
- **Several servers each send only their own events**, since a queue is never
  shared. An event is sent by whichever server took the feedback.
- **When the server stops**, requests finish first. Then what's queued has five
  seconds, and whatever is left is logged as lost.
- **A receiver that says when to try again**, with `Retry-After`, is left alone
  until then, or given up on when that's more than five minutes.
- **Each format writes the event its own way**, in a file such as `discord.go`. What
  users wrote goes into a chat message only through `plain`, which stops it adding
  links, mentions or formatting, and cuts it to fit. The author and footer of a
  Discord message are only ever text, so there it's just cut.
- **An image is read from storage when its message's turn comes**, never while it's
  queued. If it can't be read, or sending it fails, the message goes without it.
- **To add a type of event**, name it in `EventTypes`, with its data's own struct,
  never a resource of the API's, so a change to one doesn't change the other. Write
  it in every format. Then
  describe it in [Webhooks](../webhooks.md#events) and the
  [event concept](../../docqet/concepts/event.md).

## Updates, for apps and for the team

_A [prototype](../../docqet/features/updates.md), there only on a server
started with `FEATURE_UPDATES_ENABLED=true`._

```text
GET    /api/v1/products/{product}/projects/{project}/updates                     what an app shows: published updates and releases
GET    /api/v1/products/{product}/projects/{project}/objects/{id}/content          an image or video on one
GET    /api/v1/products/{product}/updates                       every update, drafts among them, newest first
POST   /api/v1/products/{product}/updates                       draft one
PATCH  /api/v1/products/{product}/updates/{id}                  change one, published or not
DELETE /api/v1/products/{product}/updates/{id}                  delete a draft
POST   /api/v1/products/{product}/updates/{id}/publish          show it to users, closing what it answers if asked
POST   /api/v1/products/{product}/updates/{id}/take-back        make it a draft again
POST   /api/v1/products/{product}/updates/{id}/files            attach an image or video, an object already uploaded
DELETE /api/v1/products/{product}/updates/{id}/files/{object}   take it off, and delete it
```

Releases are the same, at `/releases`, without files.

- **Only the first two are open to other sites.** They take the app's public
  key, as `?key=`, and
  [anyone who has it can read them](../../docqet/tradeoffs/app-keys-are-public.md).
  They answer with only what users are meant to read, never a draft, a doc, a
  commit or whose feedback it answers. Everything else is behind sign-in, where
  there is one.
- **Who's read what stays in their browser.** The server is never told.
- **Only images and videos can be attached.** An app can read an object only
  while it's on a published update of its own project, and any other is a 404.

## Objects, the files people upload

_There on a server started with either feature above._

```text
POST   /api/v1/products/{product}/objects                 upload a file, as its bytes, for ?project=, called ?name=
GET    /api/v1/products/{product}/objects/{id}            what it is: its name, type and size
GET    /api/v1/products/{product}/objects/{id}/content    the file itself
DELETE /api/v1/products/{product}/objects/{id}            delete one nothing has
```

- **Whatever has a file has its `objectId`**, and the file is always read here.
  What an app's user adds to feedback is sent with it, and becomes an object.
- **An object is on one thing at most**, and goes when that lets go of it, so a
  picture on feedback can't end up on an update.
- **All of it is behind sign-in**, where there is one. An app has only the
  route above, with its key.
- **Files come through the server, never from the store's own address**, so
  taking an update back takes its files back too. Where one is stored is never
  shown.
- **A file's type is worked out from its bytes**, never from what it's called.
  Images and videos are shown, anything else is downloaded, and nothing in
  either can run in the browser. The most one can be is 10 MB.

## Tools for assistants

`/mcp` serves the Model Context Protocol over HTTP, with its
[Go SDK](https://github.com/modelcontextprotocol/go-sdk), on a server started with
`FEATURE_ASSISTANTS_ENABLED=true`. It keeps no session, so any server sharing
the database can answer any request. The code is in `api/internal/handlers/mcp`.

| Tools | For |
| --- | --- |
| `list_products`, `get_status`, `search_docs`, `list_docs`, `get_doc`, `get_guide` | Any assistant |
| `list_feedback`, `list_updates`, `list_releases` | Any, where feedback or updates are on |
| `add_feedback`, `edit_feedback`, `group_feedback`, `rename_feedback_group` | One let change things, where feedback is on |
| `draft_update`, `edit_update`, `publish_update`, `take_back_update`, and the same four for a release | One let change things, where updates are on |

- **A tool calls the API** in the same process, with the assistant's own token,
  so it can do nothing the API wouldn't let that token do. Add what a tool needs to
  the API first.
- **Lists give 50 at a time**, with the few fields that say what each is. The
  whole of the UI's resources would be too much for an assistant to read.
- **Nothing is deleted** from here, and no tool changes a doc.
- **What users see changing is marked destructive**, so an assistant asks the
  person before it publishes, takes back, or edits. Having an update publish itself
  once it's live is only in `edit_update` for that reason, never in `draft_update`.
- **The limits are the tools', not the token's.** The assistant's token works on the
  rest of the API too, as any tool's with the same access does.

## Time

_Planned for after the [MVP](../../docqet/initiatives/mvp.md), with nothing
built. The server already keeps every state applied, one per project per
commit, and never changes one, so it has what this needs._

**What it was like at a point** would be the same resources, read at that
point:

```text
GET /api/v1/products/hotel/capabilities/room-booking?at=9b1e004     as of a commit
GET /api/v1/products/hotel/gaps?at=2026-10-01T00:00:00Z&sort=risk   as of a time
```

- **`?at=` would be on every resource**, rather than a second tree of
  resources under a path such as `/at/{sha}/`.
- **For a product, a point is a time,** since its projects' commits are
  separate. `at=<time>` reads each project's latest state applied at or before
  it. `at=<sha>` reads that project at that commit, and the others as of its
  commit time.
- **Time is commit time,** not when a state was applied, so a backfill with
  `apply --from` lands where its commits happened.
- **A commit the server hasn't applied is a `404`.** It never guesses the
  nearest one.
- **Every response says the point it was read at**, in a `Docqet-At` header,
  and the UI sends it back as `?at=`, so a paginated view never mixes two
  states.

**How it changed** would be resources of their own:

```text
GET /api/v1/products/hotel/changes?since=2026-09-01&initiative=mvp
GET /api/v1/products/hotel/capabilities/room-booking/changes
GET /api/v1/products/hotel/compare?from=<sha>&to=<sha>
GET /api/v1/products/hotel/projects/hotel-bookings/commits
```

- **A change** is one entry in a log: its date, commit and project, what
  happened, such as a gap closed or a promotion, and what it's about. How a
  change is modelled is still open (see
  [the open decision on it](../../docqet/decisions/results-and-changes.md)).
- **A comparison** is the net difference between two points. It isn't a
  collection, so it's a read of its own, as GitHub's `/compare` is.
- **Changes would be worked out when a state is applied, and stored,** since
  that's when the server has the states before and after. `/changes` is then
  an ordinary paginated query.

## Conventions

These REST conventions apply:

- **Paths** are plural and kebab-case, under `/api/v1`.
- **Each endpoint returns a translated resource**, a `CapabilityResource`
  built from the state and what's derived, never a raw `state` type. The
  whole-state endpoints are the one exception: there, the state is the
  resource.
- **A list is a bare JSON array**, and an error is `{"error": "..."}`, with
  standard HTTP status codes.
- **Every list is paginated from its first version**, through
  `github.com/exalynt/turn`, with `Link` and `X-Total-Count` headers and
  never anything in the body. So filtering, sorting and search are the
  server's job, and a view that wants everything, such as the canvas or the
  feature map, pages through it. Resources are worked out in memory, so
  their lists are numbered pages, `?page=` and `?size=`, of up to 500.
- **Every response says how it can be kept**, with `Cache-Control`, as RFC 9111
  has it: `no-store`, unless its handler says otherwise. It's never left out,
  since a cache on the way only leaves a response alone by itself when its request
  has an `Authorization` header, and the UI's has a cookie. An endpoint with
  another value lists it in the spec.
- **What isn't compressed already is sent compressed** to a client that takes
  it, by `Compress`, for the API, its docs and the UI. It's `gzhttp`, not chi's,
  which ignores a client refusing gzip with `q=0`, and leaves out `Vary` when it
  doesn't compress. Uploaded files, `/auth`, `/mcp` and what apps are answered
  aren't compressed.
- **At Prototype and Alpha, endpoints change in place.** Neither promises to
  stay compatible.
- **Every endpoint is in the OpenAPI spec** as it's built, with its
  `x-stability`, and shows in the reference at `/docs/api` (see
  [API docs](api-docs.md)).
