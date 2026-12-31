---
docqet: mechanism
id: oidc-authentication
name: OIDC authentication
description: >-
  How the server lets people and tools in, or doesn't: by a token on every
  request, signed by an OIDC issuer, or Docqet's own, whose person the
  provider is asked about hourly.
---

How to set it up, with examples for each provider and CI, is in
[Setting up authentication](../../docs/authentication.md), and its routes are
in [OIDC authentication](../../docs/architecture/oidc-authentication.md). It's
built in `api/internal/auth`, which checks issuers' tokens and talks to the provider,
`api/internal/services/tokens.go`, Docqet's own tokens,
`api/internal/handlers/http/auth.go`, the middleware and the sign-in routes,
`api/internal/handlers/http/assistants.go`, how an assistant signs in, and
`api/internal/login`, how the CLI is given a token, and its stored logins.

A server is open until `OIDC_ISSUER` names the team's identity provider, so a
server run locally, as for `docqet preview`, needs no sign-in. Once it's set, every
request except the readiness probe, the sign-in routes under `/auth`, the pages
an assistant [reads how to sign in from](#connecting-an-assistant) and
[what an app sends and shows](#what-apps-send) must carry a token. It's one of two kinds:

- **One an OIDC issuer signed**, from a browser or CI. The server decides from
  the token alone, and [keeps nothing about it](../tradeoffs/no-sessions.md).
- **One of Docqet's own**, starting `dqt_`, from `docqet login` or a tool acting
  for someone. The server keeps a record of it, and it
  [always acts for a person](../tradeoffs/tokens-only-for-what-acts-for-a-person.md).

## What a request carries

- **From a browser**, the provider's ID token, in the `docqet_id` cookie the
  sign-in sets.
- **From the command line**, `Authorization: Bearer`, with whatever token the
  CLI found: `DOCQET_TOKEN`, or the token from `docqet login`.

Sending states and removing a project take a bearer token, never the cookie,
so a page on another site can't do either as someone who's signed in. Sorting
feedback and writing updates, which the UI does, take the cookie too, but only when the browser
says the request came from one of the server's own pages. A neighboring site,
such as an app's under the same domain, is refused, since the browser sends the
cookie from there as well. Each route asks for one or the other, with
`Middleware` or `MiddlewareForUI`.

What a request may do also depends on the access its token was given:

| Access | From | Reads | Changes feedback and updates | Sends states, removes a project | Lists and cuts off tokens |
| --- | --- | --- | --- | --- | --- |
| `look` | `docqet token create`, or an assistant | Yes | No | No | No |
| `change` | `docqet token create --change`, or an assistant let change things | Yes | Yes | No | No |
| `all` | `docqet login`, or any issuer's token | Yes | Yes | Yes | Yes |

A token that may not gets a 403 saying so. None can make another token: that
takes a person, in a browser.

Once a request is let in, its context carries who the token says it's from,
which `auth.IdentityFrom` reads.

## What apps send

An app's users never sign in, so the routes they give feedback and read
published updates through are the only ones in the API, besides the readiness
probe, that ask for no token. Giving feedback checks
[the app's key and site](../rules/feedback-from-the-team-or-its-apps.md)
instead. Reading updates checks only the key, since
[anyone who has it](../tradeoffs/app-keys-are-public.md) can read them. They're
mounted beside the router that asks for tokens, not let through it by their
path, so a path written oddly can't reach another route without one.

## How an issuer's token is checked

The same steps for every token an issuer signed, a person's or a tool's, all in memory:

1. **Its issuer is trusted**: `OIDC_ISSUER`, or an issuer an allow rule
   names.
2. **Its signature verifies** against that issuer's published keys. They're
   fetched when first needed and cached. A token signed with a key the server hasn't
   seen, after the issuer rotates its keys, fetches them again once.
3. **It hasn't expired.**
4. **It's meant for this server**: its audience is `OIDC_CLIENT_ID`, the
   audience of people's ID tokens, or `TOKEN_AUDIENCE`, which defaults to
   `PUBLIC_URL` and is what a CI or cloud is asked for. A rule can name its
   own `aud` instead.
5. **The allow rules let it in.**

Nothing asks the issuer about its token on a request: no userinfo, no
introspection. See
[Issuers' tokens verified locally](../tradeoffs/tokens-verified-locally.md). The
server reaches an issuer only at startup, after a key rotation, during sign-in,
and to [ask about the person](#asking-about-the-person) a token of Docqet's own
acts for.

Nothing past these steps tells a person from a tool. They differ only in the
claims their tokens carry, and the rules decide on claims.

## How a token of Docqet's own is checked

It's 260 random bits after `dqt_`, and the server keeps only its SHA-256 hash,
with its name, access, expiry, and who it acts for: the issuer, subject and
email in the ID token they allowed it with. A request's token is hashed and
looked up. One that isn't there, or has expired, gets a 401. Expired ones are
deleted as new ones are made. When it was last used is written at most once a
minute.

### Asking about the person

The provider's word on a person holds for an hour. The first request after that
uses the provider's refresh token, and lets the request in only if a new ID
token comes back, for the same person, that the allow rules still match. If the
provider refuses, or the rules no longer match, the token is deleted. One that
isn't used is never asked about.

- **The refresh token is stored encrypted** with AES-GCM, under a key derived
  with HKDF from the token itself, which the server doesn't keep. A copy of the
  database gives up neither. It also means cutting a token off can't revoke the
  refresh token at the provider: deleting the row destroys the only readable
  copy, since nothing can decrypt it any more.
- **Only one request asks.** Agents run several commands at once, and a
  provider that rotates refresh tokens would take a second use of one for
  theft. A request claims the check in the database, so this holds across
  server processes, and the others wait for what it finds. It carries on if
  whoever sent it gives up, so a rotated refresh token is never lost.
- **When the provider can't be reached**, the token goes on working, and the
  provider is asked again every five minutes. Four hours after its last word,
  requests get a 503 until it answers. The token isn't deleted.
- **When the provider gave no refresh token**, there's nothing to ask with, so
  the token lasts a day at most.

## Allow rules

`OIDC_ALLOW` is a JSON list of rules, each a map from claim to value:

```json
[
  {"iss": "https://accounts.google.com", "hd": "exalynt.com"},
  {"iss": "https://token.actions.githubusercontent.com", "repository": "exalynt/api"}
]
```

- **A token gets in if it matches every claim of at least one rule.** A
  claim matches when it's equal, or, for a list claim such as `groups`, when
  it contains the value.
- **Each issuer's rules decide who from it gets in.** The team's provider
  lets in everyone it signs in until a rule names it, and then only those the
  rules match. Any other issuer is trusted only through rules that name it,
  so adding a CI's rule never locks people out.
- **A rule must say more than who issued the token**, unless it's the team's
  provider. GitHub and Google issue tokens to anyone, with any audience they
  ask for, so a rule naming only `iss` would let in every repository on
  GitHub, or every Google account. The server refuses to start on one. That
  mistake, trusting GitHub's tokens on their audience alone, left hundreds of
  cloud roles open to any workflow, and AWS and Google now refuse to set it
  up.
- **Rules are checked on every request** with an issuer's token, not just at
  sign-in. For a token of Docqet's own, whose claims aren't kept, they're
  checked each hour, against the new ID token.
- **They're exact on purpose**: see
  [Allow rules match exact claims](../tradeoffs/allow-rules-match-exact-claims.md).
  The shape is Teleport's `allow` list. Google's `hd` claim covers a Google
  Workspace domain. Okta's, Entra's and Keycloak's issuer URLs already name
  the organization, so they rarely need more than a group.

With no rule naming the team's provider, the server logs a warning at
startup, because with Google that means any Google account.

## Signing in from a browser

An authorization-code sign-in with PKCE, a state and a nonce. The three are
kept in a ten-minute `docqet_login` cookie rather than on the server. The
callback checks them, exchanges the code with the client secret, checks the
ID token and the rules, and sets `docqet_id` to the raw ID token. The
browser keeps no refresh token.

A browser without a token the server accepts, on a page or when the UI's
read gets a 401, goes to `/auth/sign-in`, which decides:

- **Holding `docqet_id`**, whose token has run out, it goes straight on to
  `/auth/login` and back to the page it was on. The provider usually still
  has the person signed in, so that's a redirect, not a prompt. The cookie
  lasts until the browser closes, past its token, so this works for a new
  tab as well as an open one. An expired token in it lets nothing in.
- **Without it**, having never signed in or having signed out, it shows
  Docqet's sign-in page, with one button for the provider. The page is
  rendered by the server, needing nothing behind sign-in, and names the
  provider from its issuer URL, with its logo, for the common ones: Google,
  Microsoft, Okta, Auth0, GitLab, FusionAuth, Amazon Cognito, OneLogin,
  PingOne, JumpCloud, ZITADEL, Keycloak and authentik. Any other is named
  by its host, with a key. OIDC discovery carries no name or logo to ask
  for instead.

Signing out clears the cookie and nothing else, and shows the sign-in page,
saying the provider still has the person signed in. Going back to the UI
would send the browser through sign-in again, and the provider, still signed
in, would let the same person straight back in.

What would surprise you:

- **The cookie is the whole token**, so a token over about 4 KB, usually
  because of a large `groups` claim, can't be stored. Sign-in fails with an
  error naming the cause, rather than splitting it across cookies.
- **The return path must be local**, starting with a single `/`, so sign-in
  can't be used to send someone to another site.

## Allowing the command line a token

`docqet login` and `docqet token create` work the same way, through the
server's own client at the provider, not a client of the CLI's: see
[The CLI signs in through the server](../tradeoffs/cli-signs-in-through-the-server.md).

1. The CLI listens on a random port on `127.0.0.1`, makes a state and a PKCE
   pair, and opens the server's `/auth/cli` in a browser, with the token's name,
   access and days.
2. The page says what's being allowed. Its button, which works only from the
   server's own page, sends the person to the provider, asking for a refresh
   token.
3. The callback exchanges the provider's code, checks the ID token and the
   rules, and sends the browser to the CLI's port with a code of the server's
   own. It signs the browser in to nothing.
4. The CLI posts that code with its verifier, and gets the token. The code
   works once, for two minutes, and is useless without the verifier. The token
   is made only then, so it's never in a URL.

A login is a token like any other: access `all`, 90 days, named for the machine.
It's kept for each server in the user's config directory, readable only by
them. Signing in again cuts off the one it replaces, and `docqet logout` cuts it
off.

What would surprise you:

- **Google is asked for consent each time**, since it gives a refresh token
  only when it is.
- **Only `docqet login` and `docqet token create` open a browser.** Any other
  command whose login is missing, or has run out, exits non-zero saying to run
  `docqet login`. An agent can't finish a browser sign-in, and a tab opening in
  the middle of its work would surprise the person.

## Connecting an assistant

With `FEATURE_ASSISTANTS_ENABLED`, an AI assistant such as Claude or ChatGPT
reaches the server at `/mcp`, over the
[Model Context Protocol](https://modelcontextprotocol.io). It signs in with
OAuth, as that protocol asks, which Docqet answers itself in front of the
provider. The server doesn't start with it on and no `OIDC_ISSUER`.

1. The assistant asks `/mcp` for something with no token. The 401 names
   `/.well-known/oauth-protected-resource/mcp`, which names the server as where
   to sign in, and `/.well-known/oauth-authorization-server` says how.
2. It opens `/auth/authorize` in the person's browser. Its client ID is the
   address of a document on its company's site, which the server reads for its
   name and where its code may go. Only
   [sites Docqet knows](../tradeoffs/only-assistants-docqet-knows.md) are read,
   over https, with no redirect followed.
3. The page says which assistant it is and where the person goes back to, and
   asks whether it can look, or look and change. Whatever it asked for, looking
   is what's chosen until they change it, and `all` is never offered.
4. Its button goes on to the provider, as for the command line, and the callback
   sends the assistant a code of the server's own.
5. The assistant swaps the code, with its verifier, at `/auth/assistant-token`.
   What it gets is a token like any other, listed and cut off with the rest. It
   lasts [90 days](../tradeoffs/assistants-connect-again.md).
6. When the person signs out of Docqet in the assistant, it sends its token to
   `/auth/assistant-sign-out`, which ends it. Holding a token is enough to end it,
   and the answer never says whether it was one. An assistant that doesn't send
   it leaves the token working until it's cut off or runs out.

What would surprise you:

- **`/mcp` takes only Docqet's own tokens**, in a header: never the cookie, nor
  an issuer's token, CI's included. So a page in a browser can't use it as
  someone signed in there. A token from `docqet token create` works too.
- **A code is stored hashed with the client it's for**, so to any other client,
  the command line included, it isn't a code at all.
- **Where a code goes is checked again as it's sent**, not only when it's asked
  for. What's asked for waits in a cookie, and a neighboring site can plant one.
- **A code can go to a program on the person's own computer**, as Claude Code
  needs, on any port. Nothing proves which program is listening, so the page
  says so.
- **An assistant that only looks isn't shown the tools that change things.**
  The API would refuse it anyway.

## Credentials in the command line

Every command that talks to a server works out which one first: `--server`,
then `DOCQET_SERVER`, then `server` in `docqet.yaml`. Then it takes the first
credential it finds, in the same order on a laptop and in CI: `--token` or
`DOCQET_TOKEN`, then the stored login for that server. Logins are kept for
each server, so being signed in to several just works.

Nothing in the CLI knows about any CI: see
[CI mints its own token](../tradeoffs/ci-mints-its-own-token.md). In CI, a
step mints the CI's OIDC token into `DOCQET_TOKEN`, asking for the server's
`PUBLIC_URL` as its audience. A token given this way, a CI's or one from
`docqet token create`, is sent as it is, but only to a server `--server` or
`DOCQET_SERVER` names. `docqet.yaml` comes with the repository, so whoever
wrote it could otherwise have the token sent to a server of theirs, and
`serverClient` refuses. A stored login needs no such check, since it's only sent
to the server it's for. If a long backfill outlives a CI's, `apply` stops on the 401, and
running it again with the same `--from` carries on from where it stopped, since
sending a commit twice changes nothing.

## What it records

Nothing is stored about who signed in from a browser, or sent a state. What is
stored is who each of Docqet's own tokens acts for, until it's cut off or
expires, and, on feedback the team adds and on updates, who added, drafted or published
them: the email in their token, or its subject when it has none. Each request the
server lets in is logged with the token's issuer and subject, and its email
if it has one: at info for a request that changes something, such as sending
states or removing a project, and at debug for a read, which would otherwise fill the log as the UI
loads a page. Each sign-in is logged at info, and so is a token of Docqet's own being made or
cut off, a token the rules
turned away, with its path but not who it was, and a token that didn't
verify, with why, such as the provider's keys being out of reach, so a
server turning everyone away says why. No log holds a token or the
client secret.

## What isn't here

There's no list of people, no permissions for each project, no way to end a
browser's sign-in from the server, no sign-in without a browser, and no token
that acts for nobody.
