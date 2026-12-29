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

Taking an entry out cuts that app off, and no other.
