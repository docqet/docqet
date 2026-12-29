# What's new, for React apps

Shows the people using your app what's changed in it, without leaving it. Your
team writes each update in Docqet, or with `docqet updates`, and your app shows
it once it's published.

> **Prototype.** It may change completely or be removed. Use it only with
> made-up data: your app's key is public, so anyone who copies it can read
> what's published for your app.

## Set it up

1. Let your app in, in the server's configuration file, as
   [for feedback](../feedback/README.md#set-it-up). One entry does for both,
   unless its `allow` says only one.
   Then start the server with updates on:
   `docqet serve --feature-updates-enabled --config config.yaml`, or
   `FEATURE_UPDATES_ENABLED=true` and `CONFIG_FILE`.

2. It isn't published to a registry yet. Build it, then install it from where
   it is:

   ```sh
   cd packages/updates && npm install
   npm install /path/to/docqet/packages/updates   # in your app
   ```

3. Put the provider around your app, and a way to open it somewhere in it:

```tsx
import { UpdatesProvider, UpdatesButton } from "@docqet/updates";
import "@docqet/updates/styles.css";

<UpdatesProvider url="https://docqet.example.com" appKey="your-app-key" product="hotel" project="hotel-bookings" app="Front desk">
  <App />
</UpdatesProvider>;
```

`project` is the ID in its `docqet.yaml`. Leave `product` out when the project
isn't in one.

## How users reach it

Use as many of these as suit your app:

- **An icon with how many they haven't read**, such as in your header:
  `<UpdatesButton />`.
- **A button beside what changed**, which opens that one update:
  `<UpdatesButton update="01a2c28a-…" />`. The ID is the end of the update's
  address in Docqet, and `docqet updates show` says it too. It shows only while that update is
  published.
- **Anything of your own**, such as an item in your menu:
  `const { open, unread } = useUpdates()`, then `onClick={() => open()}`.

## What counts as read

Opening it reads everything in it. Opening one update on its own reads only
that one. It's remembered in that browser, so on another device it's all unread
again. For someone who's never had it before, what came out more than 30 days
earlier counts as read.

## Make it yours

| Prop          | What it changes                                                                                                                                            |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app`, `logo` | Your app's name and logo, at the top                                                                                                                       |
| `onFeedback`  | Offers "Give feedback", and calls this. With `@docqet/feedback`, `(update) => open({ page: "What's new", update })` ties what's said to the update it's on |
| `theme`       | Colors, corners, shadow and font, such as `{ accent: "#b3246f", radius: "18px" }`. Each is a CSS variable too, such as `--updates-accent` on `.upd`        |
| `colorScheme` | `light`, the default, `dark`, or `auto`, which follows the device                                                                                          |
| `text`        | Any of its words, such as `{ title: "Fresh out of the oven", new: "Fresh" }`                                                                               |
| `locale`      | The language dates are written in. The browser's by default                                                                                                |

## Try it

From the root of this repository, each in a terminal of its own where it keeps
running:

```sh
make run              # the server, with updates on, on localhost:8080
make examples         # the hotel examples, once the server is up
make updates-samples  # some made-up updates
make feedback-demo    # a made-up app to read them in, on localhost:5180
```
