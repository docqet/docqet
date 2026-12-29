# Feedback for React apps

Lets the people using your app say what's broken, missing or good, in their
own words, from where they are in it. What they say goes to your Docqet
server, where your team sorts it and sees it beside the docs it's about.

> **Prototype.** It may change completely or be removed. Use it only with
> made-up data: your app's key is public, so anyone who copies it can send
> feedback as your app.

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

   Then start the server with feedback on:
   `docqet serve --feature-feedback-enabled --config config.yaml`, or
   `FEATURE_FEEDBACK_ENABLED=true` and `CONFIG_FILE`. Everything the file can say is in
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
   npm install @docqet/feedback@latest
   ```

3. Put the provider around your app, and a button somewhere in it:

```tsx
import { FeedbackProvider, FeedbackButton } from "@docqet/feedback";
import "@docqet/feedback/styles.css";

<FeedbackProvider url="https://docqet.example.com" appKey="your-app-key" product="hotel" project="hotel-bookings" app="Front desk">
  <App />
  <FeedbackButton />
</FeedbackProvider>;
```

`project` is the ID in its `docqet.yaml`, with at least one state applied to
the server. Leave `product` out when the project isn't in one.

`appKey` is the key you made up. It's fine for it to be in your app's code: it
says only which app feedback is from, and works only from the sites you listed.

## Replace its key, or cut it off

Each takes a change to the server's file, and a restart.

- **To replace a key**, add the new one beside the old one, release your app with
  the new one, then take the old one out. Both work in the meantime, for pages
  people already have open.
- **To cut the app off**, take its entry out.

## How much it takes

By default one address can send 60 pieces at once, then 5 a minute, and 1 GB an
hour. Past that, the form keeps what the user said and asks them to try again in
a few minutes. Your app's total is never limited. The server logs each time it
happens, with the app's ID.

**If the server is behind a proxy or load balancer, list it in
`trusted-proxies`.** Otherwise all your users look like one address, and share
its limits.

## Versions

It has no versions of its own yet. Each deploy of Docqet publishes it as
`latest`, under a version made from the commit, such as
`0.0.0-20261217191941-2f6ed948c28e`, and any of them may break your app. Your
lockfile keeps you on the one you installed until you run
`npm install @docqet/feedback@latest` again.

At some point it will probably move to a repository of its own, so it can have
its own versioning.

## How users reach it

Use as many of these as suit your app:

- **A button in the corner**: `<FeedbackButton />`.
- **A button beside something**, such as a new part of the app:
  `<FeedbackButton inline page="Split the bill" about="capability:check-out">How's this working?</FeedbackButton>`.
- **Anything of your own**, such as an item in your menu:
  `const { open } = useFeedback()`, then `onClick={() => open()}`.

Each takes `page`, `address`, `about` and `title` (`open` as its argument), for feedback given
from there. They take `update` too, an update's ID, which
[What's new](../updates/README.md) gives you.

## Say where they are

```tsx
useFeedbackPage({ page: "Check-out", address: "/rooms/:room/check-out", about: "capability:check-out" });
```

In a page of your app, it names the page, and ties what's said there to the
docs the page is about, which your team can change. `about` takes one
reference or several. A gap, tradeoff, mechanism or component in a product is
`gap:<project>/<id>`. Without it, the browser's path is sent, never its query.

## What's sent

What the user says and attaches, where they were, and nothing else unless you
choose it:

- `user`: an ID that tells your users apart, so your team sees how many said
  something. Without one, each piece counts as one user.
- `metadata`: anything else, as `{ Version: "4.12.0", Role: "Front desk" }`.

## Make it yours

| Prop          | What it changes                                                                                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `app`, `logo` | Your app's name and logo, at the top of the form                                                                                                                                                                                           |
| `email`       | An address people can write to as well, such as `"help@example.com"`. The form offers it before they send, after, and when sending fails                                                                                                   |
| `types`       | What users can say it is. Each counts as one of Docqet's four, such as `{ as: "issue", name: "Broken", icon, description, question, color }`, and `color: false` leaves it in the theme's accent. `false` doesn't ask. All four by default |
| `summary`     | Whether the form has a line to sum it up in. Off by default, as your team can write one in Docqet                                                                                                                                          |
| `theme`       | Colors, corners, shadow and font, such as `{ accent: "#b3246f", radius: "18px" }`. Each is a CSS variable too, such as `--feedback-accent` on `.fbk`                                                                                       |
| `colorScheme` | `light`, the default, `dark`, or `auto`, which follows the device                                                                                                                                                                          |
| `text`        | Any of its words, such as `{ title: "Tell us anything" }`                                                                                                                                                                                  |

## Try it

From the root of this repository, each in a terminal of its own where it
keeps running:

```sh
make run              # the server, with feedback on, on localhost:8080
make examples         # the hotel examples, once the server is up
make feedback-samples # some made-up feedback, to sort
make feedback-demo    # a made-up app to give feedback in, on localhost:5180
```
