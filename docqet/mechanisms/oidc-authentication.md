---
docqet: mechanism
id: oidc-authentication
name: OIDC authentication
description: >-
  How the server lets people and tools in, or doesn't: it verifies a token an
  OIDC issuer signed, against the allow rules, on every request, and keeps
  nothing.
---

How to set it up, with examples for each provider and CI, is in
[Setting up authentication](../../docs/authentication.md), and its routes are
in [OIDC authentication](../../docs/architecture/oidc-authentication.md). It's
built in `api/internal/auth`, which checks tokens and talks to the provider,
`api/internal/handlers/http/auth.go`, the middleware and the sign-in routes, and
`api/internal/login`, the CLI's stored logins.

A server is open until `OIDC_ISSUER` names the team's identity provider, so a
server run locally, as for `docqet preview`, needs no sign-in. Once it's set, every
request except the readiness probe, the sign-in routes under `/auth` and
[what an app sends and shows](#what-apps-send) must carry a token an OIDC issuer signed, and the server decides from that token
alone whether to let it in. It keeps no sessions, users or keys, and mints
nothing: see [No sessions](../tradeoffs/no-sessions.md) and
[No tokens of Docqet's own](../tradeoffs/no-tokens-of-its-own.md).

## What a request carries

- **From a browser**, the provider's ID token, in the `docqet_id` cookie the
  sign-in sets.
- **From the command line**, `Authorization: Bearer`, with whatever token the
  CLI found: `DOCQET_TOKEN`, or the ID token from `docqet login`.

Sending states and removing a project take a bearer token, never the cookie,
so a page on another site can't do either as someone who's signed in. Sorting
feedback and writing updates, which the UI does, take the cookie too, but only when the browser
says the request came from one of the server's own pages. A neighboring site,
such as an app's under the same domain, is refused, since the browser sends the
cookie from there as well. Each route asks for one or the other, with
`Middleware` or `MiddlewareForUI`.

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

## How a token is checked

The same steps for every token, a person's or a tool's, all in memory:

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

Nothing asks the provider about a token on a request: no userinfo, no
introspection. See
[Tokens verified locally](../tradeoffs/tokens-verified-locally.md). The
server reaches an issuer only at startup, after a key rotation, and to
exchange, refresh or revoke during sign-in. A provider outage stops new
sign-ins, not requests with tokens already issued.

Nothing past these steps tells a person from a tool. They differ only in the
claims their tokens carry, and the rules decide on claims.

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
- **Rules are checked on every request**, not just at sign-in, and again when
  the CLI renews its token.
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

## Signing in from the command line

`docqet login` signs in through the server's own client at the provider, not
a client of its own: see
[The CLI signs in through the server](../tradeoffs/cli-signs-in-through-the-server.md).

1. The CLI listens on a random port on `127.0.0.1`, makes a state, a nonce
   and a PKCE pair, and opens the server's `/auth/cli` in a browser.
2. The server sends the person to the provider with the CLI's code challenge
   and nonce, and a state that carries the CLI's port.
3. The server's callback doesn't exchange this code. It passes it on to the
   CLI's port.
4. The CLI posts the code, its verifier and its nonce to the server, which
   exchanges it with the client secret and returns the ID token and refresh
   token. A code someone intercepts is useless without the CLI's verifier.

The tokens are kept for each server in the user's config directory, readable
only by them. When the ID token expires, the CLI renews it through the
server, which adds the client secret and checks the rules again. A refresh
token is useless anywhere else, since only the server holds the secret.
`docqet logout` revokes the refresh token at the provider and deletes both.

What would surprise you:

- **Renewing takes a lock file.** Agents run several commands at once, and a
  provider that rotates refresh tokens would leave all but one of them with a
  dead token, signing the person out.
- **Only `docqet login` opens a browser.** Any other command whose login is
  missing, or won't renew, exits non-zero saying to run `docqet login`. An
  agent can't finish a browser sign-in, and a tab opening in the middle of its
  work would surprise the person.

## Credentials in the command line

Every command that talks to a server works out which one first: `--server`,
then `DOCQET_SERVER`, then `server` in `docqet.yaml`. Then it takes the first
credential it finds, in the same order on a laptop and in CI: `--token` or
`DOCQET_TOKEN`, then the stored login for that server. Logins are kept for
each server, so being signed in to several just works.

Nothing in the CLI knows about any CI: see
[CI mints its own token](../tradeoffs/ci-mints-its-own-token.md). In CI, a
step mints the CI's OIDC token into `DOCQET_TOKEN`, asking for the server's
`PUBLIC_URL` as its audience. A token found this way is sent as it is and
never renewed. If a long backfill outlives it, `apply` stops on the 401, and
running it again carries on from where it stopped, since sending a commit
twice changes nothing.

## What it records

Nothing is stored about who signed in or sent a state. The exceptions are
feedback the team adds, and updates, which keep who added, drafted or published
them: the email in their token, or its subject when it has none. Each request the
server lets in is logged with the token's issuer and subject, and its email
if it has one: at info for a request that changes something, such as sending
states or removing a project, and at debug for a read, which would otherwise fill the log as the UI
loads a page. Each sign-in is logged at info, and so is a token the rules
turned away, with its path but not who it was, and a token that didn't
verify, with why, such as the provider's keys being out of reach, so a
server turning everyone away says why. No log holds a token or the
client secret.

## What isn't here

There's no list of people, no permissions for each project, no way to end a
sign-in from the server, no sign-in without a browser, and no token Docqet
issues itself. Each would bring back state or a key, which is what this
design does without. If ending a sign-in from the server is ever needed,
sessions are the way back: minted tokens would need a signing key, and still
need stored state to be revoked.
