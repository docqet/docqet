# Setting up authentication

_For teams running their own Docqet server: how to make it sign people in
through your identity provider, let your CI send states, and let tools act for
people. Sign-in is at **Alpha**: it works end to end, and may still
change._

A Docqet server lets in anyone who can reach it until you point it at an
OpenID Connect (OIDC) identity provider, such as Google, Microsoft Entra ID,
Okta or Keycloak. Once you do:

- **People** sign in with the account they already have there, in the
  browser or with `docqet login`.
- **CI and other tools** send a short-lived token their platform mints, such
  as GitHub Actions' or GitLab's, so there's no secret to store or rotate.
- **Scripts and tools acting for a person** use a token that person makes with
  `docqet token create`, which may only look, or also change feedback and
  updates.
- **Allow rules** say exactly who gets in: a domain, a group, a repository.
- **The server keeps no users, passwords or browser sessions.** It keeps a
  record of each token it issues, to the command line or a tool, and who it acts
  for, and asks your provider about them every hour it's used.
- **Every request needs a token**, but for two: an app sending [feedback](../packages/react/README.md#feedback) or
  showing [updates](../packages/react/README.md#whats-new), whose users never sign in.

Without it, keep the server where only your team can reach it, such as on a
private network or behind access you already run. A server on your own
machine, as for `docqet preview`, needs nothing set up.

## Before you start

- **The server's address.** Pick the address people will use, such as
  `https://docqet.example.com`. That's its `PUBLIC_URL`, and the provider
  will send people back to `<PUBLIC_URL>/auth/callback` after they sign in.
- **HTTPS.** Serve it over https in production. If a proxy or load balancer
  handles TLS, the server can listen on plain http behind it, but
  `PUBLIC_URL` must still be the `https://` address. That's what makes the
  sign-in cookie `Secure`.
- **One server for each team or client.** Everyone who signs in sees every
  project on the server. There are no permissions for each project, so a
  client whose projects must stay apart from another's gets a server of its
  own.

## 1. Register Docqet at your identity provider

Create a **web application** client, sometimes called an app registration or
an OAuth client, that uses the authorization-code flow and a client secret.
Every provider needs the same three things from you:

| Setting          | Value                                       |
| ---------------- | ------------------------------------------- |
| Application type | Web application, with a client secret       |
| Redirect URI     | `<PUBLIC_URL>/auth/callback`, and only that |
| Scopes           | `openid email profile`                      |

You'll come away with an **issuer URL**, a **client ID** and a **client
secret**. The `docqet login` command signs in through this same client, so
there's no second client to register for it.

### Google

1. In the Google Cloud console, open **APIs & Services → Credentials**, and
   create an **OAuth client ID** of type **Web application**. If asked, set up
   the consent screen first: **Internal** keeps it to your Google Workspace.
2. Add `<PUBLIC_URL>/auth/callback` under **Authorized redirect URIs**.
3. The issuer is `https://accounts.google.com`.

Anyone with a Google account can sign in to a Google client, so always add an
allow rule with your Workspace domain in the `hd` claim (see
[step 3](#3-decide-who-gets-in)).

### Microsoft Entra ID

1. In **App registrations**, make a **New registration**, for accounts in
   this organizational directory only. Add a **Web** redirect URI of
   `<PUBLIC_URL>/auth/callback`.
2. Under **Certificates & secrets**, add a client secret. Its **Value** is
   the client secret, and the **Application (client) ID** on the overview is
   the client ID.
3. The issuer is `https://login.microsoftonline.com/<tenant ID>/v2.0`, with
   your **Directory (tenant) ID**. Use your tenant's issuer, not `common` or
   `organizations`.
4. To let in only a group, add a **groups claim** under **Token
   configuration**. Entra sends group object IDs, not names, so the rule
   names the group's object ID.

### Okta

1. Under **Applications**, create an app integration: **OIDC**, of type
   **Web Application**.
2. Allow the **Authorization Code** and **Refresh Token** grant types, so
   `docqet login` and tools' tokens last more than a day, and set the sign-in redirect URI to
   `<PUBLIC_URL>/auth/callback`.
3. The issuer is your Okta domain, such as `https://example.okta.com`, or a
   custom authorization server's, such as
   `https://example.okta.com/oauth2/default`.
4. To let in only a group, add a groups claim to the ID token in the app's
   or authorization server's settings, and add `groups` to `OIDC_SCOPES` if
   the claim is tied to that scope.

### Keycloak

1. In your realm, create a client of type **OpenID Connect**, with **Client
   authentication** on and **Standard flow** enabled.
2. Set **Valid redirect URIs** to `<PUBLIC_URL>/auth/callback`. The client
   secret is on the client's **Credentials** tab.
3. The issuer is `https://<keycloak host>/realms/<realm>`.
4. To let in only a group, add a **Group Membership** mapper to the client's
   dedicated scope, named `groups`, with **Full group path** off and **Add
   to ID token** on.

### Others

Any provider that publishes `/.well-known/openid-configuration` under its
issuer works the same way. Signing in with a GitHub account doesn't, because
GitHub's sign-in for people isn't OIDC. GitHub Actions' tokens are, so CI can
use them (see [Sending states from CI](#sending-states-from-ci)).

## 2. Configure the server

`docqet serve` reads these environment variables, each also a flag of the
same name in lower case, such as `--oidc-issuer`. Setting `OIDC_ISSUER` turns
sign-in on.

| Variable             | Default                | What it does                                                                                                                      |
| -------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `OIDC_ISSUER`        |                        | Your provider's issuer URL. Unset, the server lets in anyone who can reach it                                                     |
| `OIDC_CLIENT_ID`     |                        | The client ID. Required with the issuer                                                                                           |
| `OIDC_CLIENT_SECRET` |                        | The client secret. Required with the issuer, and never logged                                                                     |
| `PUBLIC_URL`         |                        | The server's address as people reach it, such as `https://docqet.example.com`. Required with the issuer                           |
| `OIDC_ALLOW`         |                        | The allow rules, as JSON: see [step 3](#3-decide-who-gets-in)                                                                     |
| `OIDC_SCOPES`        | `openid email profile` | The scopes asked for at sign-in, such as adding `groups`                                                                          |
| `TOKEN_AUDIENCE`     | `PUBLIC_URL`           | The audience a token minted by CI must carry. It must be unique to this server. URLs are compared with any trailing slash removed |

The server refuses to start if the issuer is set and anything it requires is
missing, if it can't read the provider's discovery document, if an allow rule
isn't valid, or if `OIDC_ALLOW` is set without `OIDC_ISSUER`.

With Docker:

```sh
docker run -d -p 8080:8080 \
  -v docqet-data:/var/lib/docqet \
  -e DATABASE_PATH=/var/lib/docqet/docqet.db -e MIGRATE=true \
  -e PUBLIC_URL=https://docqet.example.com \
  -e OIDC_ISSUER=https://accounts.google.com \
  -e OIDC_CLIENT_ID=1234567890-abc.apps.googleusercontent.com \
  -e OIDC_CLIENT_SECRET \
  -e OIDC_ALLOW='[{"iss": "https://accounts.google.com", "hd": "example.com"}]' \
  ghcr.io/docqet/docqet
```

`-e OIDC_CLIENT_SECRET` with no value passes on the one in your shell. Keep
the secret in your platform's secret store, such as a Kubernetes secret or
Compose's `env_file`, never in a file you commit.

## 3. Decide who gets in

`OIDC_ALLOW` is a JSON list of rules. Each rule is a set of claims a token
must carry, and a token gets in if it matches **every** claim of **at least
one** rule:

```json
[
  { "iss": "https://accounts.google.com", "hd": "example.com" },
  {
    "iss": "https://token.actions.githubusercontent.com",
    "repository": "example/api",
    "ref": "refs/heads/main"
  }
]
```

This lets in everyone in the `example.com` Google Workspace, and GitHub
Actions runs on the `main` branch of `example/api`.

- **Every rule names `iss`**, the issuer whose tokens it's about.
- **Values match exactly**, with no wildcards or patterns. A value is a
  string, a boolean or a number. A list claim, such as `groups`, matches if
  it contains the value.
- **Your provider lets in everyone it signs in until a rule names it.** Then
  only the people its rules match get in. The server logs a warning at
  startup when no rule names it, since with Google that means any Google
  account.
- **Any other issuer gets in only through rules that name it**, so adding a
  rule for CI never locks people out.
- **A rule for any issuer but your provider must name more than `iss`.**
  GitHub and Google issue tokens to anyone, for any audience they ask for, so
  a rule with only `iss` would let in every repository on GitHub. The server
  refuses to start on one.
- **A rule may name `aud`**, the audience its tokens carry, for a token
  that can't carry the server's address, such as one for an Entra app ID
  URI. It replaces the audiences the server otherwise accepts.
- **Rules are checked on every request**, so a change takes effect when the
  server restarts with it, even for people already signed in. For the command
  line and tools acting for people, they're checked every hour instead.

| Who                                | Rule                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------ |
| A Google Workspace domain          | `{"iss": "https://accounts.google.com", "hd": "example.com"}`                              |
| A group at Entra, Okta or Keycloak | `{"iss": "<OIDC_ISSUER>", "groups": "docqet-users"}`, or the group's object ID at Entra    |
| GitHub Actions in one repository   | `{"iss": "https://token.actions.githubusercontent.com", "repository": "example/api"}`      |
| GitHub Actions in one organization | `{"iss": "https://token.actions.githubusercontent.com", "repository_owner": "example"}`    |
| GitLab CI in one project           | `{"iss": "https://gitlab.com", "project_path": "example/api"}`                             |
| A Google service account           | `{"iss": "https://accounts.google.com", "email": "ci@my-project.iam.gserviceaccount.com"}` |

Rules match only on claims in the token itself. Narrow CI rules down as far
as you can, such as to one branch with `ref`, or to a protected one with
GitLab's `ref_protected`.

## 4. Check it works

1. **Start the server** and look for `sign-in is on` in its log, with your
   issuer. A warning that no allow rule names your issuer means everyone it
   signs in gets in.
2. **The readiness probe stays open**, for your load balancer or
   orchestrator: `curl -i <PUBLIC_URL>/api/v1/readyz` answers 200.
3. **The API needs a token**: `curl -i <PUBLIC_URL>/api/v1/products` answers 401.
4. **Open `<PUBLIC_URL>`** in a browser. Docqet's sign-in page names your
   provider. Its button sends you there, then back to Docqet, signed in.
5. **From a terminal**, run `docqet login --server <PUBLIC_URL>`, then
   `docqet list capabilities --product` in a project whose `docqet.yaml`
   names that server and its product.

## Signing in from the command line

People sign in once on each machine:

```sh
docqet login                                    # the server in docqet.yaml
docqet login --server https://docqet.example.com
docqet logout                                   # ends the login at once
```

`docqet login` opens your browser, and prints the address too, for when it
can't. The page says what you're allowing, then signs you in at your provider.
Every command then finds the server from `--server`, then
`DOCQET_SERVER`, then `server:` in `docqet.yaml`, and the login for it. A
login lasts 90 days, as long as your provider still lets you in and gave the
server a refresh token, and a day if it gave none. Logins are kept in your user config directory, one for each server,
readable only by you.

Only `docqet login` and `docqet token create` ever open a browser. Any other command that isn't signed
in exits non-zero saying to run `docqet login`, so a coding agent stops and
asks you rather than trying to sign in.

## Letting a tool act for you

A script or tool of yours gets a token of its own, so it never needs your
login:

```sh
docqet token create "nightly report"            # may only look, for 90 days
docqet token create "triage" --change --days 30 # may change feedback and updates too
docqet token list                               # everything acting for you
docqet token revoke 1a2b3c4d                    # cuts one off at once
```

The token is printed once. Keep it in the tool's secret store, and give it to
the tool in `DOCQET_TOKEN`, with the server in `DOCQET_SERVER`, or as
`Authorization: Bearer` to the API. Whatever
it's allowed, it can't send states, remove a project or make another token, and
the most it can last is a year.

It acts for you, so it stops working within about an hour of your provider, or
the allow rules, no longer letting you in. If your provider can't be reached, it
goes on working until four hours after the provider last answered.

`docqet token list` shows each machine you're signed in on too, and each AI
assistant [you've connected](connecting-an-assistant.md). If you lose
one, revoke its login the same way.

## Sending states from CI

CI sends its platform's own OIDC token in `DOCQET_TOKEN`, minted for the
server's `PUBLIC_URL` as the audience, and an allow rule lets it in. Nothing
is stored in CI, and nothing needs rotating. Mint the token right before
`docqet apply`, since these tokens last only minutes.

Name the server in `DOCQET_SERVER` or `--server`, even when `docqet.yaml` does.
`docqet` won't send a token to a server only `docqet.yaml` names, since anyone
who can change that file could have the token sent to a server of theirs.

The published image has no `git`, which `apply` needs, so install `docqet`
in the job with `go install github.com/docqet/docqet/api/cmd/docqet@latest`.

**GitHub Actions:**

```yaml
jobs:
  docqet:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write # lets the job mint an OIDC token
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0 # apply looks for the server's last commit in the history
      - uses: actions/setup-go@v5
        with:
          go-version: "1.26"
      - run: go install github.com/docqet/docqet/api/cmd/docqet@latest
      - name: Send states
        env:
          DOCQET_SERVER: https://docqet.example.com
        run: |
          export DOCQET_TOKEN=$(curl -sSf -H "Authorization: Bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
            "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=$DOCQET_SERVER" | jq -r .value)
          docqet apply
```

**GitLab CI:**

```yaml
docqet:
  id_tokens:
    DOCQET_TOKEN:
      aud: https://docqet.example.com
  script:
    - go install github.com/docqet/docqet/api/cmd/docqet@latest
    - docqet apply --server https://docqet.example.com
```

On a self-managed GitLab, the issuer in the rule is your GitLab's address.

**A Google service account**, such as on Cloud Build:

```sh
export DOCQET_TOKEN=$(gcloud auth print-identity-token --audiences=https://docqet.example.com)
docqet apply --server https://docqet.example.com
```

**Elsewhere**, any OIDC token the platform can mint for an audience works:
mint it for `PUBLIC_URL`, or for `TOKEN_AUDIENCE` if you set one, and add a
rule naming its issuer and what identifies the job. A CI with no OIDC of its
own can't send states yet: a token from `docqet token create` isn't allowed to.

If a long `apply --from` outlives its token, it stops on the 401. Run it again
with the same `--from` and a fresh token: it carries on from where it stopped, since sending a
commit twice changes nothing.

## Signing out

- **In a browser**, go to `<PUBLIC_URL>/auth/logout`. That forgets the
  sign-in in that browser and shows the sign-in page, but you stay signed in
  at your provider, so on a shared computer sign out there too. The UI has
  no sign-out button yet.
- **On the command line**, `docqet logout` ends the login at once, and any copy
  of it.
- **To cut someone off**, remove them at your provider, or change the allow
  rules and restart the server. What they already have, in a browser, on the
  command line or in a tool, stops working usually within an hour.

## Troubleshooting

| What you see                                                          | Why, and what to do                                                                                                                                                                                        |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The server won't start: `OIDC_ISSUER needs …`                         | Set `OIDC_CLIENT_ID`, `OIDC_CLIENT_SECRET` and `PUBLIC_URL` with the issuer.                                                                                                                               |
| The server won't start on a rule                                      | A rule has no `iss`, an `aud` that isn't a string, a value that isn't a string, boolean or number, or names only `iss` for an issuer other than your provider. The error says which rule, counting from 1. |
| The provider says the redirect URI doesn't match                      | Register exactly `<PUBLIC_URL>/auth/callback`, with the same scheme, host and port as `PUBLIC_URL`.                                                                                                        |
| "You're signed in, but this server's allow rules don't let you in"    | Your token doesn't match any rule. Check the claim's exact value, such as a group's object ID at Entra, and that the claim is in the ID token at all.                                                      |
| Sign-in fails because the token is too large                          | The ID token is over about 4 KB, usually from a large `groups` claim, and won't fit in a cookie. Send fewer groups, such as only those assigned to the application.                                        |
| Every request is refused, and the log says `token refused`            | The reason follows in the log line. Often the server can't reach the provider's keys, or its clock is off.                                                                                                 |
| `docqet` says a token isn't sent to a server only `docqet.yaml` names | Set `DOCQET_SERVER`, or `--server`, to the server the token is for.                                                                                                                                        |
| `docqet` says the server needs sign-in                                | Run `docqet login`, or set `DOCQET_TOKEN` in CI.                                                                                                                                                           |
| `docqet login` has to be run again every day                          | Your provider gives no refresh token. At Okta, allow the Refresh Token grant. Elsewhere, check the client may ask for `offline_access`.                                                                    |
| Every command says to log in again after upgrading the server         | Logins from before Docqet issued its own tokens no longer work. Update `docqet` too, and run `docqet login` once more.                                                                                     |
| The server answers 503, and can't check with the identity provider    | It hasn't reached your provider for four hours, so it won't vouch for the people its tokens act for. They work again once it can.                                                                          |
| CI gets 401                                                           | Mint the token with the server's `PUBLIC_URL`, or `TOKEN_AUDIENCE`, as its audience, and mint it right before `apply`.                                                                                     |
| CI gets 403                                                           | The token isn't matched by a rule. Its claims are its middle part, between the dots, base64url-encoded JSON: decode it on your machine, not on a website, and compare them with the rule.                  |

## What it doesn't do

- **No permissions for each project.** Everyone let in sees every project and
  can send states, people and CI alike.
- **No list of users** on the server, and no way for whoever runs it to end
  someone else's sign-in or tokens from it. Removing them at the provider stops them signing in again, and
  what they already have stops working usually within an hour.
- **No sign-in without a browser** for people, such as a device code.
- **No API keys that belong to nobody.** CI uses its platform's OIDC tokens, and
  every token Docqet issues acts for a person.

Why it works this way, and every tradeoff behind it, is in the
[OIDC authentication](../docqet/mechanisms/oidc-authentication.md)
mechanism. How it's built is in
[its architecture doc](architecture/oidc-authentication.md).
