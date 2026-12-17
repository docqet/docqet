# Feedback for React apps

Lets the people using your app say what's broken, missing or good, in their
own words, from where they are in it. What they say goes to your Docqet
server, where your team sorts it and sees it beside the docs it's about.

> **Prototype.** It may change completely or be removed. Use it only with
> made-up data: anyone who can reach the server can send it feedback and, as
> the server has to run with no sign-in for now, read what's there.

## Set it up

1. Run the server with feedback on: `docqet serve --feedback`, or
   `FEEDBACK=true`. It's off otherwise, and the server won't start with both
   feedback and sign-in on.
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

<FeedbackProvider url="http://localhost:8080" product="hotel" project="hotel-bookings" app="Front desk">
  <App />
  <FeedbackButton />
</FeedbackProvider>;
```

`project` is the ID in its `docqet.yaml`, with at least one state applied to
the server. Leave `product` out when the project isn't in one.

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
from there.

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
