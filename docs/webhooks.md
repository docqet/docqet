# Webhooks

_[Webhooks](../docqet/capabilities/send-events-to-other-tools.md) are a
prototype: use only made-up data. What they send can change without notice._

A Docqet server can tell your other tools when something happens, by sending an
HTTP request to an address you choose. It follows
[Standard Webhooks](https://www.standardwebhooks.com), so you can check what you
receive with [its libraries](https://github.com/standard-webhooks/standard-webhooks/tree/main/libraries).

- [Set one up](#set-one-up)
- [Events](#events): [`feedback.received`](#feedbackreceived)
- [What a request looks like](#what-a-request-looks-like)
- [Check that it's from your server](#check-that-its-from-your-server)
- [Answering, and retries](#answering-and-retries)
- [Change a secret](#change-a-secret)
- [When something's wrong](#when-somethings-wrong)

## Set one up

1. **Make a secret**, a different one for each webhook:

   ```sh
   echo "whsec_$(openssl rand -base64 32)"
   ```

2. **Add the webhook** to the server's
   [configuration file](../docqet/concepts/server-configuration.md#webhooks). Keep
   the secret, and the address if it has a token in it, in environment variables:

   ```yaml
   webhooks:
     support-inbox:
       url: ${SUPPORT_WEBHOOK_URL}
       secrets:
         - ${SUPPORT_WEBHOOK_SECRET}
       events: [feedback.received]
   ```

3. **Set `PUBLIC_URL`** to the server's address as people reach it, such as
   `https://docqet.example.com`, so events can link to files. With sign-in on,
   it's already set.
4. **Restart the server.** It logs `webhooks are on`, with their IDs. It doesn't
   start when it can't use one, and says which and why.

Feedback has to be on too, with `FEATURE_FEEDBACK_ENABLED=true`.

**Slack, Microsoft Teams and other chat tools** take messages only in formats of
their own. Put something that translates in between, such as n8n, Zapier or a
small function.

## Events

| Event | Sent when |
| --- | --- |
| [`feedback.received`](#feedbackreceived) | New feedback is kept, from an app's user or added by the team |

A webhook is sent only the events it lists.

### `feedback.received`

Sent once for each new piece of [feedback](../docqet/concepts/feedback.md), after
it's kept. Changing, grouping or closing feedback sends nothing.

```json
{
  "type": "feedback.received",
  "timestamp": "2026-12-29T15:04:05Z",
  "data": {
    "id": "019b6a3e-5c1d-7c52-9a51-3f0c8a4be1d7",
    "product": "hotel",
    "project": "hotel-bookings",
    "from": "user",
    "type": "issue",
    "summary": "",
    "words": "The total changes when I go back a step.",
    "page": "Check out",
    "address": "/checkout",
    "docs": ["capability:check-out"],
    "files": [
      {
        "objectId": "019b6a3e-5c0a-7f0e-8d3b-6b1f2a9c4e55",
        "name": "total.png",
        "contentType": "image/png",
        "size": 482113,
        "url": "https://docqet.example.com/api/v1/products/hotel/objects/019b6a3e-5c0a-7f0e-8d3b-6b1f2a9c4e55/content"
      }
    ]
  }
}
```

| In `data` | What it is |
| --- | --- |
| `id` | The feedback's ID |
| `product`, `project` | The IDs of what it's about. A project in no product has the same ID for both |
| `from` | `user`, for what a user said, in the app or passed on by the team. `team`, for the team's own |
| `type` | `issue`, `idea`, `question`, `praise`, or `null` when nobody has said |
| `summary` | A line saying what it's about, or empty |
| `words` | What was said, up to 10,000 characters. Empty when only files were added |
| `page`, `address` | Where in the app the user was: what the app calls it, and its path. Each can be empty |
| `docs` | References to the docs it's about |
| `files` | The files added to it, up to five. Empty when there are none |

Each of `files` has:

| Field | What it is |
| --- | --- |
| `objectId` | The file's ID |
| `name` | Its name when it was added, which can be empty |
| `contentType` | What it is, worked out from its contents. Anything but a common image or video is `application/octet-stream` |
| `size` | Its size in bytes |
| `url` | Where to open it. Left out when the server has no `PUBLIC_URL` |

- **Files are linked, never sent.** Opening one takes
  [signing in](authentication.md), where the server has sign-in on, so a person
  can follow the link but
  [a tool can't fetch the file](../docqet/gaps/attached-files-need-sign-in.md).
- **It doesn't say who gave the feedback**, and leaves out the metadata sent with
  it. What they wrote is sent as they wrote it, so it can still name someone.
- **Never trust what's in it.** Anyone using the app may have written it. Show it
  only as text, and never let an automation or an AI act on what it says.

## What a request looks like

It's a `POST` with a JSON body. Every event has the same three fields:

| Field | What it is |
| --- | --- |
| `type` | The event's type, such as `feedback.received` |
| `timestamp` | When it happened, in UTC, as RFC 3339 has it |
| `data` | What it's about, which depends on the type |

New fields can be added at any time, so ignore any you don't know.

These headers come with it:

| Header | What it is |
| --- | --- |
| `webhook-id` | The event's ID, the same each time it's tried, and for every webhook it's sent to |
| `webhook-timestamp` | When this attempt was made, in seconds since 1970 |
| `webhook-signature` | One signature for each of the webhook's secrets, separated by spaces |

## Check that it's from your server

Anyone who learns your address can send to it, so check every request before
using it. With a Standard Webhooks library, such as JavaScript's
`standardwebhooks`:

```js
import { Webhook } from "standardwebhooks";

const webhook = new Webhook(process.env.DOCQET_WEBHOOK_SECRET);

// body is the request's body exactly as it arrived, before any JSON parsing.
// It throws when the signature is wrong, or the request is too old.
const event = webhook.verify(body, headers);
```

Without one:

1. Join `webhook-id`, `webhook-timestamp` and the body as it arrived, with a `.`
   between each.
2. Work out its HMAC-SHA256. The key is what follows `whsec_` in the secret,
   decoded from base64.
3. Encode that in base64, and put `v1,` before it. It has to match one of the
   signatures in `webhook-signature`. Compare them in constant time.
4. Refuse a request whose `webhook-timestamp` is more than five minutes from now,
   so nobody can send you an old one again.

## Answering, and retries

- **Answer with any status from 200 to 299**, within 15 seconds. Do slow work
  after answering: a webhook is sent one event at a time, so the next one waits.
- **Anything else is a failure**, a redirect included, since they're never
  followed. The event is tried three times in all: at once, 5 seconds later, and
  30 seconds after that. Then
  [it's lost](../docqet/gaps/events-lost-when-a-tool-is-down.md).
- **Answer `410 Gone`** to be sent nothing more until the server restarts.
- **The same event can arrive twice**, such as when your answer is lost on the
  way. Keep each `webhook-id` you've handled, and skip one you've seen.
- **Up to 500 events wait** for each webhook, only in memory. More than that are
  lost, and so is what's still waiting a few seconds after the server is told to
  stop.

Feedback is always kept, whatever happens to its event, and nobody giving it
waits for your tool.

## Change a secret

1. Put the new secret first, and keep the old one:

   ```yaml
   secrets:
     - ${SUPPORT_WEBHOOK_SECRET}
     - ${SUPPORT_WEBHOOK_OLD_SECRET:-}
   ```

2. Restart the server. Each request is now signed with both.
3. Move your tool to the new secret.
4. Unset the old one's variable, and restart the server again.

## When something's wrong

The server logs each event by its ID and its webhook's, never the address, a
secret, or what was sent.

| The log says | What to do |
| --- | --- |
| `event sent` | It arrived. Look in your tool, for the `webhook-id` that `event` gives |
| `event not sent, trying again` | Nothing yet: `error` says why it failed |
| `event lost` | `error` says why. The feedback is still in Docqet |
| `webhook stopped until the server restarts` | Your tool answered `410 Gone`. Fix it, then restart the server |
| Nothing for new feedback | Check for `webhooks are on` at the start of the log, and that the webhook lists `feedback.received` |
