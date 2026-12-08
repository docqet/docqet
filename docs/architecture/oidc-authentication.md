# OIDC authentication

_How the server is configured to let people and tools in through OIDC: the
settings, the allow rules, the routes, and examples for each provider and CI.
Part of [how `docqet` is built](README.md)._

How it works, and why, is in the
[OIDC authentication](../../docqet/mechanisms/oidc-authentication.md) mechanism and the
tradeoffs it names. This is the reference for setting it up.

## Running it locally

Leave every `OIDC_*` setting unset. The server is then open, and logs a
`warn` at startup saying so. `docqet ui` never signs anyone in. Neither needs
`docqet login`: with no login and no `DOCQET_TOKEN`, the CLI sends no token,
and an open server asks for none.

## Settings

Each variable is also a flag, like the other `serve` settings, with no
`DOCQET_` prefix. Setting `OIDC_ISSUER` turns sign-in on.

| Variable             | Default                | What it does                                                                                                                                                  |
| -------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OIDC_ISSUER`        |                        | The team's identity provider's issuer URL, read through `/.well-known/openid-configuration`. For Entra, the issuer for one tenant, not `common`. Unset, the server is open |
| `OIDC_CLIENT_ID`     |                        | Required with the issuer                                                                                                                                      |
| `OIDC_CLIENT_SECRET` |                        | Required with the issuer. Never logged                                                                                                                        |
| `PUBLIC_URL`         |                        | Required with the issuer: the server's address as people reach it. The provider redirects to `<PUBLIC_URL>/auth/callback`, the only redirect address to register |
| `OIDC_SCOPES`        | `openid email profile` | The scopes asked for, such as adding `groups`. The CLI's sign-in adds `offline_access` when the provider's discovery document lists it                            |
| `TOKEN_AUDIENCE`     | `PUBLIC_URL`           | The audience a token minted by a CI or cloud must carry. It must be unique to this server. URLs are compared with any trailing slash removed                    |
| `OIDC_ALLOW`         |                        | The allow rules, as a JSON list of claim maps                                                                                                                 |

The server refuses to start when the issuer is set and anything it requires
is missing, or when `OIDC_ALLOW` is set without it.

## Allow rules

`OIDC_ALLOW` is a JSON list of objects. Each key is a claim, and each value a
string, boolean or number.

- **Every rule names `iss`.** A rule may also name `aud`, which replaces the
  accepted audiences for the tokens that match it, for providers whose
  audience can't be the server's URL, such as an Entra app ID URI.
- **A token gets in if it matches every claim of at least one rule.** Values
  are compared for equality, and a list claim matches if it contains the
  value. There are no wildcards.
- **Each issuer decides its own.** `OIDC_ISSUER` with no rule naming it lets
  in everyone it signs in, and logs a `warn` at startup. Rules naming it
  narrow that down. Any other issuer is trusted only through rules that name
  it.
- **The server refuses to start** on JSON it can't parse, a rule without
  `iss`, a rule naming only `iss` for any issuer but `OIDC_ISSUER`, or an
  issuer whose discovery fails.

| Who                                | Rule                                                                                |
| ---------------------------------- | ----------------------------------------------------------------------------------- |
| Google Workspace people            | `{"iss": "https://accounts.google.com", "hd": "exalynt.com"}`                       |
| A group at Okta or Entra           | `{"iss": "<OIDC_ISSUER>", "groups": "docqet-users"}`                                |
| GitHub Actions in one repository   | `{"iss": "https://token.actions.githubusercontent.com", "repository": "exalynt/api"}` |
| GitHub Actions in an organization  | `{"iss": "https://token.actions.githubusercontent.com", "repository_owner": "exalynt"}` |
| GitLab CI                          | `{"iss": "https://gitlab.com", "project_path": "exalynt/api"}`                      |
| A Google service account           | `{"iss": "https://accounts.google.com", "email": "ci@proj.iam.gserviceaccount.com"}` |
| Client credentials at the provider | `{"iss": "<OIDC_ISSUER>", "azp": "<client id>"}`, or `cid` or `appid`, by provider    |

```sh
OIDC_ALLOW='[
  {"iss": "https://accounts.google.com", "hd": "exalynt.com"},
  {"iss": "https://token.actions.githubusercontent.com", "repository": "exalynt/api"}
]'
```

## Routes

With sign-in on, every route except `/api/v1/readyz` and `/auth/*` needs the
`docqet_id` cookie or a bearer token. Without one, UI routes redirect to
`/auth/login?return=…`, and API calls get a 401, which the UI answers by
loading `/auth/login?return=<current path>`. Sending states takes a bearer
token only.

| Route                                                     | Does                                                                                                                                                                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `GET /auth/login?return=<path>`                           | Puts a state, a nonce, a PKCE verifier and the return path in `docqet_login` (HttpOnly, Path=/auth, 10 minutes), and redirects to the provider. The return path must start with one `/`                 |
| `GET /auth/callback`                                      | Checks the state against the cookie, exchanges the code, checks the ID token and the rules, sets `docqet_id` (HttpOnly, SameSite=Lax, Path=/, Secure over https, expiring with the token), and redirects back. A state starting `cli.` is passed on to the CLI instead |
| `GET /auth/logout`                                        | Clears `docqet_id`, and stays on a page saying the provider still has the person signed in. Going back to the UI would sign them straight back in                                                      |
| `GET /auth/cli?port=…&state=…&nonce=…&code_challenge=…`    | Redirects to the provider with the CLI's challenge and nonce, and a state of `cli.<port>.<cli state>`. Adds `offline_access` if discovery lists it, and `access_type=offline`, which only Google reads |
| `POST /auth/token`                                        | Takes the code, verifier and nonce, exchanges them, checks the ID token and rules, and returns the ID token, the refresh token and the expiry                                                          |
| `POST /auth/refresh`                                      | Takes a refresh token, refreshes it at the provider, checks the new ID token and rules, and returns it with any rotated refresh token                                                                 |
| `POST /auth/revoke`                                       | Passes a refresh token to the provider's revocation endpoint, when discovery lists one                                                                                                                  |

## The CLI

- **Which server:** `--server`, then `DOCQET_SERVER`, then `server` in
  `docqet.yaml`.
- **Which credential:** `--token` or `DOCQET_TOKEN`, then the stored login
  for that server. With neither, a server that has sign-in on answers 401,
  and the CLI exits non-zero naming both ways in.
- **`docqet login`** and **`docqet logout`** take `--server` too. Tokens are
  kept for each server in the user's config directory, mode `0600`, with a
  lock file around renewing. Only `login` opens a browser.
- **`apply`** prints the branch it's on before sending anything.

## Getting a token in CI

Ask for the server's `PUBLIC_URL` as the audience.

- **GitHub Actions:** the job sets `permissions: id-token: write`, then:

  ```sh
  export DOCQET_TOKEN=$(curl -sSf -H "Authorization: Bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
    "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=https://docqet.example.com" | jq -r .value)
  docqet apply
  ```

- **GitLab CI:** `id_tokens: { DOCQET_TOKEN: { aud: https://docqet.example.com } }`.
- **A Google service account:**
  `export DOCQET_TOKEN=$(gcloud auth print-identity-token --audiences=https://docqet.example.com)`.
- **With Google as the provider**, tools use service-account ID tokens:
  Google issues no JWT access tokens for client credentials.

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
provider, ending a sign-in from the server, and any token Docqet issues
itself.
