# Docqet for React apps

Puts two things from your Docqet server in your app:

- **[Feedback](#feedback)**: the people using it say what's broken, missing or
  good.
- **[What's new](#whats-new)**: they read what's changed in it.

Use either or both. Each has its own import and styles, so an app gets only
what it uses.

> **Prototype.** It may change completely or be removed. Use it only with
> made-up data: your app's key is public, so anyone who copies it can send
> feedback as your app, and read what's published for it.

## Set it up

1. Let your app in, in the server's configuration file, with a key you make up,
   such as with `openssl rand -hex 16`:

   ```yaml
   # config.yaml
   feedback:
     apps:
       front-desk:
         product: hotel
         project: hotel-bookings
         sites:
           - https://desk.example.com
         keys:
           - ${FRONT_DESK_KEY}
   ```

   One entry does for both feedback and updates, unless its `allow` says only
   one. Then start the server with what you want on, such as
   `docqet serve --feature-feedback-enabled --feature-updates-enabled --config config.yaml`,
   or `FEATURE_FEEDBACK_ENABLED=true`, `FEATURE_UPDATES_ENABLED=true` and
   `CONFIG_FILE`. Everything the file can say is in
   [Server configuration](../../docqet/concepts/server-configuration.md).

2. Install it in your app, from GitHub Packages. GitHub asks for a token even
   for public packages, so make a
   [personal access token (classic)](https://github.com/settings/tokens) with
   `read:packages`, set it as `GITHUB_TOKEN`, and add this to your app's
   `.npmrc`, which names the variable and never holds the token:

   ```ini
   @docqet:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
   ```

   Then:

   ```sh
   npm install @docqet/react@latest
   ```

3. Put a provider around your app for each part you use, as
   [Feedback](#feedback) and [What's new](#whats-new) say. Both take these:

   - `url`: your Docqet server's address.
   - `appKey`: the key you made up. It's fine for it to be in your app's code: it
     says only which app this is, and feedback with it is taken only from the
     sites you listed.
   - `project`: the ID in its `docqet.yaml`, with at least one state applied to
     the server.
   - `product`: its product's ID. Leave it out when the project isn't in one.

## Feedback

People say what's broken, missing or good, in their own words, from where they
are in your app. It goes to your Docqet server, where your team sorts it and
sees it beside the docs it's about.

```tsx
import { FeedbackProvider, FeedbackButton } from "@docqet/react/feedback";
import "@docqet/react/feedback/styles.css";

<FeedbackProvider url="https://docqet.example.com" appKey="your-app-key" product="hotel" project="hotel-bookings" app="Front desk">
  <App />
  <FeedbackButton />
</FeedbackProvider>;
```

### How users reach the form

Use as many of these as suit your app:

- **A button in the corner**: `<FeedbackButton />`.
- **A button beside something**, such as a new part of the app:
  `<FeedbackButton inline page="Split the bill" about="capability:check-out">How's this working?</FeedbackButton>`.
- **Anything of your own**, such as an item in your menu:
  `const { open } = useFeedback()`, then `onClick={() => open()}`.

Each takes `page`, `address`, `about` and `title` (`open` as its argument), for feedback given
from there. They take `update` too, an update's ID, which
[What's new](#whats-new) gives you.

### Say where they are

```tsx
useFeedbackPage({ page: "Check-out", address: "/rooms/:room/check-out", about: "capability:check-out" });
```

In a page of your app, it names the page, and ties what's said there to the
docs the page is about, which your team can change. `about` takes one
reference or several. A gap, tradeoff, mechanism or component in a product is
`gap:<project>/<id>`. Without it, the browser's path is sent, never its query.

### What's sent

What the user says and attaches, where they were, and nothing else unless you
choose it:

- `user`: an ID that tells your users apart, so your team sees how many said
  something. Without one, each piece counts as one user.
- `metadata`: anything else, as `{ Version: "4.12.0", Role: "Front desk" }`.

### Make the form yours

| Prop          | What it changes                                                                                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app`, `logo` | Your app's name and logo, at the top of the form                                                                                                                                                                                           |
| `email`       | An address people can write to as well, such as `"help@example.com"`. The form offers it before they send, after, and when sending fails                                                                                                   |
| `types`       | What users can say it is. Each counts as one of Docqet's four, such as `{ as: "issue", name: "Broken", icon, description, question, color }`, and `color: false` leaves it in the theme's accent. `false` doesn't ask. All four by default |
| `summary`     | Whether the form has a line to sum it up in. Off by default, as your team can write one in Docqet                                                                                                                                          |
| `theme`       | Colors, corners, shadow and font, such as `{ accent: "#b3246f", radius: "18px" }`. Each is a CSS variable too, such as `--feedback-accent` on `.fbk`                                                                                       |
| `colorScheme` | `light`, the default, `dark`, or `auto`, which follows the device                                                                                                                                                                          |
| `text`        | Any of its words, such as `{ title: "Tell us anything" }`                                                                                                                                                                                  |

### How much it takes

By default one address can send 60 pieces at once, then 5 a minute, and 1 GB an
hour. Past that, the form keeps what the user said and asks them to try again in
a few minutes. Your app's total is never limited. The server logs each time it
happens, with the app's ID.

**If the server is behind a proxy or load balancer, list it in
`trusted-proxies`.** Otherwise all your users look like one address, and share
its limits.

## What's new

People read what's changed in your app without leaving it. Your team writes each
update in Docqet, or with `docqet updates`, and your app shows it once it's
published.

```tsx
import { UpdatesProvider, UpdatesButton } from "@docqet/react/updates";
import "@docqet/react/updates/styles.css";

<UpdatesProvider url="https://docqet.example.com" appKey="your-app-key" product="hotel" project="hotel-bookings" app="Front desk">
  <App />
</UpdatesProvider>;
```

### How users reach the panel

Use as many of these as suit your app:

- **An icon with how many they haven't read**, such as in your header:
  `<UpdatesButton />`.
- **A button beside what changed**, which opens that one update:
  `<UpdatesButton update="01a2c28a-…" />`. The ID is the end of the update's
  address in Docqet, and `docqet updates show` says it too. It shows only while that update is
  published.
- **Anything of your own**, such as an item in your menu:
  `const { open, unread } = useUpdates()`, then `onClick={() => open()}`.

### What counts as read

Opening it reads everything in it. Opening one update on its own reads only
that one. It's remembered in that browser, so on another device it's all unread
again. For someone who's never had it before, what came out more than 30 days
earlier counts as read.

### Make the panel yours

| Prop          | What it changes                                                                                                                                           |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app`, `logo` | Your app's name and logo, at the top                                                                                                                      |
| `onFeedback`  | Offers "Give feedback", and calls this. With the feedback form, `(update) => open({ page: "What's new", update })` ties what's said to the update it's on |
| `theme`       | Colors, corners, shadow and font, such as `{ accent: "#b3246f", radius: "18px" }`. Each is a CSS variable too, such as `--updates-accent` on `.upd`       |
| `colorScheme` | `light`, the default, `dark`, or `auto`, which follows the device                                                                                         |
| `text`        | Any of its words, such as `{ title: "Fresh out of the oven", new: "Fresh" }`                                                                              |
| `locale`      | The language dates are written in. The browser's by default                                                                                               |

## Replace its key, or cut it off

Each takes a change to the server's file, and a restart.

- **To replace a key**, add the new one beside the old one, release your app with
  the new one, then take the old one out. Both work in the meantime, for pages
  people already have open.
- **To cut the app off**, take its entry out.

## Versions

It has no versions of its own yet. Each deploy of Docqet publishes it as
`latest`, under a version made from the commit, such as
`0.0.0-20261217191941-2f6ed948c28e`, and any of them may break your app. Your
lockfile keeps you on the one you installed until you run
`npm install @docqet/react@latest` again.

At some point it will probably move to a repository of its own, so it can have
its own versioning.

## Try it

From the root of this repository, each in a terminal of its own where it
keeps running:

```sh
make run              # the server, with both on, on localhost:8080
make examples         # the hotel examples, once the server is up
make feedback-samples # some made-up feedback, to sort
make updates-samples  # some made-up updates
make feedback-demo    # a made-up app with both, on localhost:5180
```
