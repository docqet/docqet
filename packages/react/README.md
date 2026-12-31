# Docqet for React apps

Puts three things from Docqet in your app:

- **[Feedback](#feedback)**: the people using it say what's broken, missing or
  good.
- **[What's new](#whats-new)**: they read what's changed in it.
- **[Stability](#stability)**: they see how stable each part of it is.

Use any of them. Each has its own import and styles, so an app gets only
what it uses.

> **What's new is a prototype.** It may change completely or be removed. Use it
> only with made-up data.
>
> **Feedback and Stability are in alpha.** They work, but are still taking shape,
> so expect frequent breaking changes and bugs.
>
> Your app's key is public, so anyone who copies it can send feedback as your
> app, and read what's published for it.

## Set it up

For feedback and what's new. [Stability](#stability) needs only step 2.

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

When something breaks, give it the `error` too, as
[an error's details](#an-errors-details) says.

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
- `metadata`: anything else, as `{ Version: "4.12.0", Role: "Front desk" }`. The
  names are shown to your users as you give them.
- `contact`: [their email address](#their-email-address).
- `details`: [an error's details](#an-errors-details).

The form always has "See what's sent", which shows everything that goes with
what they write, exactly as it's sent.

#### Collect them on the server first

The server keeps an email address or an error's details only from an app whose
entry says so. From any other, it keeps the rest of the feedback, and logs what
it left out:

```yaml
feedback:
  apps:
    front-desk:
      # …
      collect: [email, error-details]
```

It won't start with either unless people [sign in](../../docs/authentication.md)
to it, since anyone who can reach a server without sign-in can read what's on
it. Update the server before your app: an older one refuses feedback with
something it doesn't know in it.

#### Their email address

```tsx
<FeedbackProvider contact={{ email: user.email }} …>
```

| Setting  | What it does                                                                                                                                                              | If left out  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `email`  | Their address, when your app knows it. They can change it when they're asked                                                                                              | They type it |
| `send`   | `"ask"` has a box to tick, "You can email me about this". `"always"` has none: the form says the address is sent. If your app doesn't know the address, it asks after all | `"ask"`      |
| `ticked` | Whether the box starts ticked                                                                                                                                             | `false`      |

Your team sees whether the user said they can be emailed, or your app only sent
the address. Only people reading feedback in Docqet's UI see the address. The
command line, agents, AI assistants and webhooks don't.

#### An error's details

Turn them on, and open the form with the error, such as from your error
boundary, inside the provider:

```tsx
<FeedbackProvider details={{ send: "ask" }} …>
```

```tsx
const { open } = useFeedback();
<button onClick={() => open({ error })}>Tell us what happened</button>;
```

The form asks what they were doing, and they can send what broke with nothing
written. On an ordinary issue it offers the technical details alone: the browser,
and your app's last messages.

| Setting  | What it does                                                                                                                                        | If left out                                                   |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `send`   | `"ask"` has a box to tick. `"always"` has none: the form says they're sent. They only ever go with an issue                                         | `"ask"`                                                       |
| `ticked` | Whether the box starts ticked                                                                                                                       | `true` after something breaks, and `false` on any other issue |
| `clean`  | Your own function, which gets each part's text and returns it without what shouldn't be sent, such as `(text) => text.replaceAll(guest, "[guest]")` | Only what's below is taken out                                |

With `details` set, the form keeps your app's last 20 `console.warn` and
`console.error` messages and uncaught errors in memory, and sends them only with
feedback. Objects in them are never opened: each is `{…}`. Your browser's console
will say those messages come from this library, which passes them on.

Email addresses, IDs and whatever follows the path in a web address are taken out
of all of it. **Names and anything else personal aren't**, so take care what your
app logs, and use `clean` for what you know can be in it.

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

## Stability

Marks the parts of your app with the stability level their capabilities have in
Docqet, and says what that means. You name the capability and never a level, so
when your team promotes it, the mark changes the next time your app is built.

It needs [`docqet`](../../docs/installing.md) wherever your app is built, your CI
included, and Vite.

1. Add the plugin, which reads the levels from the docs beside your app:

   ```ts
   // vite.config.ts
   import { docqet } from "@docqet/react/stability/vite";

   export default defineConfig({ plugins: [react(), docqet()] });
   ```

   - `root`: your Docqet project's folder, from your app's, when `docqet.yaml`
     isn't in it or above it. When your repository has several projects, list
     their folders, or globs that match them:

     ```ts
     docqet({ root: [".", "src/site", "src/games/*"] });
     ```

     Their capabilities are read together from the files beside your app, so a
     build shows what its own commit says, with no server. A glob takes only the
     folders with a `docqet.yaml` of their own, and needs Node 22 or later. One
     that matches none fails the build, and so does a capability that two
     projects declare differently. Add the plugin once, with every folder, not
     once for each.

   - `product: true`: read your product's other projects too, for capabilities
     another repository declares. They come from your Docqet server, so the build
     needs its address and a way in, as `docqet` does anywhere: `DOCQET_SERVER`
     and `DOCQET_TOKEN`, or your `docqet login`. Build your app again when one of
     them changes level. It takes a single project as its `root`.

2. Put the provider around your app:

   ```tsx
   import levels from "@docqet/react/stability/levels";
   import { StabilityProvider } from "@docqet/react/stability";
   import "@docqet/react/stability/styles.css";

   <StabilityProvider levels={levels}>
     <App />
   </StabilityProvider>;
   ```

3. Put a mark beside each part, naming its capability:

   ```tsx
   <h2>
     Groups <StabilityMark of="capability:group-bookings" />
   </h2>
   ```

A capability your app names that Docqet doesn't have fails the build, as long as
its reference is written out whole somewhere in your code, such as
`"capability:group-bookings"`. The levels are read once, so start your dev server
again to see one you've changed.

**Your app's code has the name and level of every capability that's been
started**, marked or not, and anyone using it can find them. Drafts are left out.

### Where a mark goes

Beside the thing it's about:

- **A page that is one capability** has it on its title, `size="extra-long"`, and
  in your navigation, `size="short"`.
- **A page with several** has none of its own. Each button or section has its own.

What's GA has no mark unless you set `showGa`, and a draft never has one.

### The mark

| Prop          | What it does                                                                                                             | If left out           |
| ------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------- |
| `of`          | The capability                                                                                                           | Required              |
| `name`        | What your app calls it                                                                                                   | The capability's name |
| `size`        | `short`, the cells alone, for buttons and navigation, `long`, with the level's name, or `extra-long`, for a page's title | `long`                |
| `popover`     | `false` leaves it out. In a link or a button it opens on hover alone                                                     | `true`                |
| `colorScheme` | For a mark on something darker or lighter than the app around it, such as a dark button                                  | The provider's        |

### The banner

`<StabilityBanner of="capability:group-bookings" />` is for the few places where
missing the level would cost someone something, such as data that's made up. It
takes `name` too, `title` and what's inside it for your own words, and `action`,
a button of yours.

### Make them yours

On the provider:

| Prop          | What it changes                                                                                                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `showGa`      | Whether what's GA is marked too                                                                                                                                                                                             |
| `theme`       | The popover's and banner's surface, corners, shadow and font, such as `{ card: "#fffdf8", radius: "18px" }`. Each is a CSS variable too, such as `--stability-card` on `.stb`. The levels' colors are the same in every app |
| `colorScheme` | `light`, the default, `dark`, or `auto`, which follows the device                                                                                                                                                           |
| `text`        | Any of its words, to translate them                                                                                                                                                                                         |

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
make run              # the server, with both on, on localhost:8090
make examples         # the hotel examples, once the server is up
make feedback-samples # some made-up feedback, to sort
make updates-samples  # some made-up updates
make feedback-demo    # a made-up app with all three, on localhost:5180
```
