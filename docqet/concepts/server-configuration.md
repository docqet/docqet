---
docqet: concept
id: server-configuration
name: Server configuration
description: >-
  How a team's server is set up: the flags and environment variables it's
  started with, and a configuration file, usually `config.yaml`.
confused-with:
  - concept: concept:project
    summary: >-
      what `docqet.yaml` marks and describes, in its own repository. The server's configuration says how the server runs, and which apps it lets in, whatever projects are on it.
---

The server reads it once, when it starts. Changing it takes a restart.

## The file

It's YAML, named `config.yaml` and kept at `/etc/docqet/config.yaml` by
convention. The server is told where it is, with `--config` or `CONFIG_FILE`,
and never looks for it. Without either, there's no file.

```yaml
trusted-proxies:
  - 10.0.0.0/8

feature:
  feedback:
    enabled: true
  updates:
    enabled: true

storage:
  provider: s3
s3:
  endpoint: https://nyc3.digitaloceanspaces.com
  bucket: docqet-files
  access-key-id: ${FILES_KEY_ID}
  secret-access-key: ${FILES_SECRET}

feedback:
  limits:
    per-address:
      burst: 60
      per-minute: 5
      data-per-hour: 1GB
  apps:
    front-desk:
      product: hotel
      project: hotel-bookings
      sites:
        - https://desk.example.com
      keys:
        - ${FRONT_DESK_KEY}
        - ${FRONT_DESK_OLD_KEY:-}
      allow: [feedback, updates]
      collect: [email, error-details]

webhooks:
  support-inbox:
    url: ${SUPPORT_WEBHOOK_URL}
    secrets:
      - ${SUPPORT_WEBHOOK_SECRET}
      - ${SUPPORT_WEBHOOK_OLD_SECRET:-}
    events: [feedback.received]
  team-discord:
    url: ${DISCORD_WEBHOOK_URL}
    format: discord
    products: [hotel]
    events: [feedback.received]
```

- **Each part of the server has a section**, such as `feedback`. What's about
  the whole server, such as `trusted-proxies`, is in none.
- **Things there can be several of are named by their ID**, such as
  `front-desk`, which is lowercase with hyphens, like a doc's ID.
- **Names of more than one word have hyphens**, as docs' fields do.
- **A setting that's also an environment variable has the same name**, its
  section first: `level` in a `log` section would be `LOG_LEVEL`.

## Environment variables in it

A value can be filled in from the environment, so a secret is never written in
the file. It's written as Docker Compose writes it:

| Written | Becomes |
| --- | --- |
| `${NAME}` | The variable's value. The server doesn't start when it isn't set |
| `${NAME:-default}` | The variable's value, or `default` when it isn't set or is empty |
| `$$` | A plain `$` |

## Features

`feature.feedback.enabled` and `feature.updates.enabled` turn
[feedback](feedback.md) and [updates](update.md) on for the whole server. Each
is off by default. They're also `FEATURE_FEEDBACK_ENABLED` and
`FEATURE_UPDATES_ENABLED`.

`feature.assistants.enabled`, or `FEATURE_ASSISTANTS_ENABLED`, lets people
[connect an AI assistant](../capabilities/connect-an-assistant.md) to the server.
It's off by default, because what an assistant reads goes to the company behind
it. The server doesn't start with it on and no sign-in set up.

## Where uploaded files are kept

`storage.provider` says where the images, videos and documents on feedback and
updates go. Each setting is a variable and a flag too, so `bucket` in `s3` is
`S3_BUCKET` and `--s3-bucket`.

| Setting | What it is | Default |
| --- | --- | --- |
| `storage.provider` | `local`, a directory; `s3`, any S3-compatible bucket; or `memory`, gone when the server stops | `local` |
| `storage.local-dir` | The directory, for `local` | `data/objects` |
| `s3.endpoint` | The service's URL | Amazon S3's own |
| `s3.region` | The bucket's region | `us-east-1` |
| `s3.bucket` | The bucket, already there and private | |
| `s3.access-key-id`, `s3.secret-access-key` | The access key | |
| `s3.use-path-style` | Whether the bucket is named in the URL's path, as MinIO needs | `false` |

`s3` needs its bucket and access key, and the server doesn't start without
them, or with an endpoint that isn't an `http` or `https` address. Changing the provider doesn't move the files already kept.

## What it keeps in memory

The server keeps each project's docs in memory once it has read them, and up to
64 MB of the pages it made from them, so pages load without reading or working
them out again. What was applied last shows
at once either way.

| Setting | What it is | Default |
| --- | --- | --- |
| `cache.provider` | `memory`, or `noop` to keep none of either | `memory` |
| `cache.memory-max-states` | The most it keeps, one for each project and some for what each had before. Set it above the number of projects on the server, or pages load slowly | `64` |

They're also `CACHE_PROVIDER` and `CACHE_MEMORY_MAX_STATES`.

## Trusted proxies

`trusted-proxies` lists the addresses, or ranges of them, of the proxies and
load balancers in front of the server. Only they are believed when they say
which address a request came from. Without it, a request comes from whatever
connected to the server, so behind a proxy everyone shares one address, and
its limits.

## How much feedback an address can send

`feedback.limits.per-address` bounds what apps' users send from one address.
Each setting left out has its default:

| Setting | Bounds | Default |
| --- | --- | --- |
| `burst` | The pieces it can send at once | 60 |
| `per-minute` | The pieces a minute it can send after that | 5 |
| `data-per-hour` | What those pieces add up to in an hour, counted from the first, such as `500MB` or `1GB` | `1GB` |

They're for slowing down misuse, not people: an office sharing one address can
all say something on the same morning. What an app sends in all is never
limited, since someone misusing its key would then shut out its users.

## Apps that send feedback

Each entry in `feedback.apps` lets one app send [feedback](feedback.md), and
show the [updates](update.md) published for its project:

- **`product`** and **`project`**: the IDs of what its feedback is about, and
  whose updates it shows.
  Leave `product` out when the project isn't in one.
- **`sites`**: where the app runs, each a scheme and host, with a port if it
  has one, such as `https://desk.example.com`.
- **`keys`**: what the app sends to say which app it is. There can be several,
  so a new one works beside the old one while the app moves to it. An empty one
  is left out, and an app needs at least one.
- **`allow`**: what the app can do, `feedback`, `updates` or both. Left out,
  it's both. Either only works while its [feature](#features) is on.
- **`collect`**: what the app's feedback can keep about a user beyond its
  metadata, `email`, `error-details` or both. Left out, it's neither, and
  feedback that comes with one is kept without it. The server doesn't start with
  either and no sign-in set up.

Taking an entry out cuts that app off, and no other.

## Webhooks

Each entry in `webhooks` is one [webhook](webhook.md), another tool the server
sends [events](event.md) to:

- **`url`**: the tool's address, `https` or `http`. Use `http` only on a network
  of your own, since what's sent can be read on the way.
- **`format`**: how what's sent is written, `standard` or `discord`. Left out, it's
  `standard`, the event as [Standard Webhooks](https://www.standardwebhooks.com)
  has it.
- **`secrets`**: only for `standard`, what each event is signed with, so the tool can
  tell it came from this server. Each is `whsec_` and then 24 to 64 random bytes in base64. There
  can be several, so a new one works beside the old one while the tool moves to
  it. An empty one is left out, a `standard` webhook needs at least one, and no two
  webhooks share one. `discord` can't have any.
- **`images`**: only for `discord`, whether a message shows the first image on the
  feedback. Left out, it's `false`, and files stay in Docqet. With `true`, Discord
  gets a copy, which everyone in the channel sees and Docqet can't delete.
- **`events`**: the types of event it's sent, at least one. The only type so far
  is `feedback.received`, which needs the feedback [feature](#features) on.
- **`products`**: the IDs of the products it's told about. Left out, it's told about
  every product on the server. It can't be empty. A project in no product is named
  by its own ID.

With no entries, nothing is sent. Links to feedback and its files need the server's own
address, `PUBLIC_URL`. How to make a secret, check an event and answer it is in
[Webhooks](../../docs/webhooks.md).
