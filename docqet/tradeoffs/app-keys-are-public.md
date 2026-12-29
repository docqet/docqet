---
docqet: tradeoff
id: app-keys-are-public
name: An app's key is public
kind: product
on: [capability:take-feedback-in-an-app, capability:show-updates-in-an-app]
description: >-
  An app says which it is with a key anyone using it can find, rather than
  having a server of its own vouch for its users.
benefit: >-
  Any app can take feedback and show updates, with no server of its own
  and no users signed in. Setting it up is one key.
drawback: >-
  Someone who copies the key can send made-up feedback, and say it's from any
  user, until the app's key is replaced or the app is cut off. Anyone who has
  the key can also read the app's updates, so nothing private can go in
  one.
---

Nothing an app keeps in a browser can be secret, so a key there can only say
which app it is. All it allows is sending feedback about that app's project and
reading its published updates, never reading any feedback. How much
[one address can send](../concepts/server-configuration.md#how-much-feedback-an-address-can-send)
is limited.

Two alternatives were weighed:

- **The app's server signs who each user is.** Nobody else can send feedback,
  and who said it can be trusted, but it takes a server and users who sign in.
- **The app's server sends the feedback on**, with a secret. Nobody else can
  send it, but every app needs a server to do it.

Look again when a team needs to trust how many users said something, or junk
keeps coming after a key is replaced.
