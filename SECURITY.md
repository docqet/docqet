# Security

Docqet is a **Prototype**, and only its latest commit on `main` is
supported.

## Reporting a vulnerability

Please don't open a public issue. Report it privately through GitHub's
[private vulnerability reporting](https://github.com/docqet/docqet/security/advisories/new),
with what you found, how to reproduce it, and what it affects.

We'll acknowledge it, keep you updated, and credit you when it's fixed,
unless you'd rather we didn't.

## Known limits

The Docqet server lets in anyone who can reach it until it's pointed at an
identity provider, as
[OIDC authentication](docs/architecture/oidc-authentication.md) says. Until
then, a server holding real projects must only be reachable by the people
allowed to see them, such as on a private network. That's by design rather
than a vulnerability. Once sign-in is set up, everyone it lets in sees every
project on the server, which is why each client gets a server of their own.
