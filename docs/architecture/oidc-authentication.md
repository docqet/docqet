# OIDC authentication

_How the server's sign-in is built: its routes, and how the CLI signs in and
finds its credentials. Part of [how `docqet` is built](README.md)._

How to set it up, with the settings, the allow rules, each provider and CI,
is in [Setting up authentication](../authentication.md), for whoever runs a
server. How it works, and why, is in the
[OIDC authentication](../../docqet/mechanisms/oidc-authentication.md)
mechanism and the tradeoffs it names. The code is in `api/internal/auth`, which
checks issuers' tokens and talks to the provider, `api/internal/services/tokens.go`,
Docqet's own tokens, `api/internal/handlers/http/auth.go` and `tokens.go`,
the middleware and the routes, and `api/internal/login`, how the CLI is given a
token, and its stored logins.

## Running it locally

Leave every `OIDC_*` setting unset. The server is then open, and logs a
`warn` at startup saying so. It doesn't need
`docqet login`: with no login and no `DOCQET_TOKEN`, the CLI sends no token,
and an open server asks for none. `docqet preview` never sends one. The tests sign in through
`api/internal/auth/oidctest`, a fake issuer, with no real provider.

## Routes

With sign-in on, every route except `/api/v1/readyz` and `/auth/*` needs the
`docqet_id` cookie or a bearer token, but for what an assistant reads to sign in, below. Without one, UI routes redirect to
`/auth/sign-in?return=…`, and API calls get a 401, which the UI answers by
loading `/auth/sign-in?return=<current path>`. Sending states and
removing a project take a bearer token only.

| Route                                                   | Does                                                                                                                                                                                                                                                                            |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /auth/sign-in?return=<path>`                       | With `docqet_id`, holding a token that's run out, redirects to `/auth/login` to renew it. Without it, shows the sign-in page, its button going to `/auth/login`, naming the provider found from `OIDC_ISSUER`, with its logo from `api/internal/handlers/http/logos/`               |
| `GET /auth/login?return=<path>`                         | Puts a state, a nonce, a PKCE verifier and the return path in `docqet_login` (HttpOnly, Path=/auth, 10 minutes), and redirects to the provider. The return path must start with one `/`                                                                                         |
| `GET /auth/callback`                                    | Checks the state against the cookie, exchanges the code, checks the ID token and the rules, sets `docqet_id` (HttpOnly, SameSite=Lax, Path=/, Secure over https, lasting until the browser closes), and redirects back. When it's for a token the CLI asked for, sends the browser to the CLI's port with a one-time code instead |
| `GET /auth/logout`                                      | Clears `docqet_id`, and shows the sign-in page, saying the provider still has the person signed in. Going back to the UI would sign them straight back in                                                                                                                       |
| `GET /auth/cli?port=…&state=…&code_challenge=…&name=…&access=…&days=…` | Shows the page saying what token the CLI is asking for. `access` is `look`, `change` or `all` |
| `POST /auth/cli` | The page's button, taken only from the server's own page. Keeps the request in `docqet_login`, and redirects to the provider, asking for a refresh token: `offline_access` if discovery lists it, and `access_type=offline`, which only Google reads |
| `POST /auth/token` | Takes the code the callback gave the CLI, and its verifier, and returns the token, once |
| `GET /.well-known/oauth-protected-resource`, and the same with `/mcp` after it | With assistants on, says `/mcp` is signed in to at this server (RFC 9728) |
| `GET /.well-known/oauth-authorization-server` | With assistants on, says how: the three routes below, PKCE, and client ID metadata documents (RFC 8414) |
| `GET /auth/authorize?client_id=…&redirect_uri=…&…` | Reads the assistant's document, and shows the page asking whether to let it in, and to do what |
| `POST /auth/authorize` | The page's button, taken only from the server's own page. Goes on to the provider as `POST /auth/cli` does |
| `POST /auth/assistant-token` | Takes the code and verifier as a form, and returns the token, once, as OAuth has it |
| `POST /auth/assistant-sign-out` | Takes a token as a form, and ends it: `200` whether or not it was one (RFC 7009) |
| `/mcp` | What an assistant asks, over MCP. Takes only a token Docqet issued. See [the server's API](api.md#tools-for-assistants) |
| `GET /api/v1/tokens` | Lists the tokens acting for whoever asks, never the tokens themselves. Needs access `all` |
| `DELETE /api/v1/tokens/{id}` | Cuts one of them off. `current` is the one the request came with |

## The CLI

- **Which server:** `--server`, then `DOCQET_SERVER`, then `server` in
  `docqet.yaml`.
- **Which credential:** `--token` or `DOCQET_TOKEN`, then the stored login
  for that server. With neither, a server that has sign-in on answers 401,
  and the CLI exits non-zero naming both ways in. A token goes only to a
  server `--server` or `DOCQET_SERVER` names: with the server from
  `docqet.yaml` alone, the CLI exits non-zero without sending it.
- **`docqet login`**, **`docqet logout`** and **`docqet token`** take `--server`
  too. A login is kept for each server in the user's config directory, mode
  `0600`. Only `login` and `token create` open a browser.
- **`apply`** prints the branch it's on before sending anything.

## Possible next steps

Documented, not built:

- **Credentials already in the environment.** The CLI fetches GitHub Actions'
  token itself when its request variables are present, the way npm's trusted
  publishing does, so no `curl` step is needed, and a long `apply` can fetch a
  fresh one. Other sources, such as a cloud metadata server, would be added
  the same way.
- **Client credentials in the CLI.** `DOCQET_CLIENT_ID` and
  `DOCQET_CLIENT_SECRET` have the CLI fetch tokens from the provider itself,
  and fetch again when they expire, for a CI with no OIDC of its own.

Left out, and added only if someone asks: wildcards or expressions in rules,
device-code or copy-a-code sign-in, exporting a person's login, a branch
check on `apply`, splitting large tokens across cookies, signing out of the
provider, ending a browser's sign-in from the server, and tokens that act for
nobody.
