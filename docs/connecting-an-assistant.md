# Connecting an AI assistant

_For whoever runs a Docqet server, and for whoever wants Claude or ChatGPT to
work with it. Connecting one is at **Alpha**: it works end to end, and may still
change._

An assistant you connect reads your product's docs and how ready each part is.
If you let it, it also sorts feedback, and writes and publishes updates. It acts
as you, through the Model Context Protocol (MCP).

**What an assistant reads goes to the company behind it**, Anthropic or OpenAI,
under whatever terms you have with them. So it's off until whoever runs the
server turns it on. Its tools don't tell it who gave feedback or their email, or who on your team wrote
an update, though feedback's own words, or the details of an error sent with it,
can name someone.

## Turn it on

You need a server with [sign-in set up](authentication.md). It must be on the
internet over https for the assistants' own apps, since Anthropic's and OpenAI's
servers call it, not your browser. Claude Code calls it from your machine, so a
server only your machine can reach is enough for that.

Set `FEATURE_ASSISTANTS_ENABLED=true`, or this in the
[configuration file](../docqet/concepts/server-configuration.md), and restart the
server:

```yaml
feature:
  assistants:
    enabled: true
```

If a proxy is in front of the server, it has to pass on `/mcp`, `/auth/` and
`/.well-known/`. The address to connect to is `PUBLIC_URL` with `/mcp` after it,
such as `https://docqet.example.com/mcp`.

## Connect it

- **Claude**, on the web, the desktop or a phone: add a custom connector with the
  address, and OAuth to sign in. On a Team or Enterprise plan, an owner adds it
  first. See
  [Claude's guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).
- **ChatGPT**, on the web: add a custom MCP server with the address, OAuth to sign
  in, and client ID metadata documents (CIMD) if it asks how it registers. Which
  plans can, and who in a workspace, is in
  [OpenAI's guide](https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt).
- **Claude Code**: `claude mcp add --transport http docqet https://docqet.example.com/mcp`,
  then `/mcp` to sign in.

Docqet's own page then opens. Check that it names the assistant you're
connecting, choose whether it can only look, or look and change, and sign in as
you always do.

Then ask it something: "What's keeping check-out from being ready?", or "Group the
open feedback about bills, and draft an update for what we fixed."

## What it can do

| | Look | Look and change |
| --- | --- | --- |
| Find and read docs, and how ready each part is | Yes | Yes |
| Help you word a doc, for you to add to the repository | Yes | Yes |
| Read feedback, updates and releases | Yes | Yes |
| Add, sort, group and close feedback | No | Yes |
| Write, publish and take back updates and releases | No | Yes |
| Delete anything, change a doc, or send states | No | No |

That's what its tools can do. The access it's given is what
[any tool acting for you](authentication.md) has, so a program on your own machine
that used it to call the server's API itself could read who gave feedback, though
never their email, and, if you let it change things, delete feedback and updates.

Feedback is written by your app's users, and someone could write some to trick
an assistant. Docqet tells assistants not to follow what they read there, and
marks what users will see as needing your say first, but it's the assistant that
asks. Read what it's about to do before you agree, and choose only looking when
that's all you need.

## Disconnect it

In Claude Code, sign out with `claude mcp logout docqet`, which ends its access
at once. Do it before you remove the server from Claude Code.

From anywhere, `docqet token list` shows every assistant acting for you, and
`docqet token revoke <id>` cuts one off at once. Use it to be sure when you remove
Docqet from Claude's or ChatGPT's own apps: Docqet ends their access if they tell
it to, but that's up to them. Otherwise it lasts 90 days, or until your
provider, or the allow rules, no longer let you in, and then you connect it
again.

To change whether it can only look, cut it off and connect it again.

## Troubleshooting

| What you see | Why, and what to do |
| --- | --- |
| The server won't start: `FEATURE_ASSISTANTS_ENABLED needs sign-in` | Set `OIDC_ISSUER` and the rest of [sign-in](authentication.md). |
| The assistant can't reach the server | It must be on the internet, over https. `curl https://docqet.example.com/.well-known/oauth-protected-resource/mcp` should answer with the address you typed as `resource`. If it doesn't, check the proxy and `PUBLIC_URL`. |
| "Docqet doesn't know this assistant" | Only Claude and ChatGPT can connect. |
| "Docqet couldn't check which assistant this is" | The server couldn't reach `claude.ai` or `chatgpt.com` over https. Let it. |
| It has to be connected again every day | Your provider gives no refresh token: see [authentication's troubleshooting](authentication.md#troubleshooting). |
| It can't see feedback or updates | They're [off on the server](developing.md#configuration). |
| It can't change anything | It was let only look. Cut it off, and connect it again. |
