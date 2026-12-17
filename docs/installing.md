# Installing docqet

`docqet` is one Go program. Install it with Go 1.26 or later:

```sh
go install github.com/docqet/docqet/api/cmd/docqet@latest   # or @<commit or tag>
```

Or, from a checkout of this repository, `make install`. A binary built this
way has no UI in it unless `make ui-build` ran first, so `docqet serve` from
it serves only the API, but every other command works. To see a project in
the UI, use the image: [See it in your browser](#see-it-in-your-browser).

## `dqt`, the shorter name

`dqt` is the same command under a shorter name: `dqt check` is
`docqet check`. `make install` and the Docker image install it beside
`docqet`. After `go install`, link it yourself:

```sh
ln -sf docqet "$(go env GOPATH)/bin/dqt"   # or $(go env GOBIN), if it's set
```

A link rather than a shell alias, so completion works for it too. Docs,
scripts and the agent kit always say `docqet`.

## Shell completion

`docqet completion <shell>` prints a script that completes its commands and
flags, for bash, zsh, fish or PowerShell. Run as `dqt`, it completes `dqt`.
Add what you use to your shell's startup:

```sh
# ~/.bashrc
source <(docqet completion bash)
source <(dqt completion bash)

# ~/.zshrc
source <(docqet completion zsh)
source <(dqt completion zsh)

# fish
docqet completion fish > ~/.config/fish/completions/docqet.fish
dqt completion fish > ~/.config/fish/completions/dqt.fish
```

## In a project

In the repository to bring Docqet to:

```sh
docqet init --id my-app --name "My App"   # writes docqet.yaml
docqet kit install                        # the agent kit; --agent claude for Claude Code
docqet check                              # exit 1 on any finding but advisory ones
```

The kit's [README](../kit/README.md) says what `docqet kit` writes, for which
agents, and how they use it. To write the first docs, ask your agent to adopt
the repository with the kit's
[`docqet-project-adopt`](../kit/skills/docqet-project-adopt/SKILL.md) skill: `/docqet-project-adopt`
in Claude Code.

## See it in your browser

Run the server on your own machine, with [Docker](https://docs.docker.com/get-docker/),
and leave it running:

```sh
docker run -d --name docqet -p 127.0.0.1:8080:8080 -e MIGRATE=true ghcr.io/docqet/docqet
```

Then, in your project, send it your work, committed or not, and open
the link it prints:

```sh
docqet preview
```

Run `docqet preview` again after each change, and reload the page. It sends
only to your own machine, never to your team's server. `docker start docqet`
starts the server again after a restart. To move to a newer one, remove it
with `docker rm -f docqet`, `docker pull ghcr.io/docqet/docqet`, and run it
again: it keeps nothing you can't send again.

If Docker answers `denied`, it's likely using an old login for `ghcr.io`. The
image is public, so `docker logout ghcr.io` fixes it.

## In CI

`go install` it the same way. The image published to GHCR is the server's,
and has no `git`, which the commands that compare with a branch need. On every pull request:

```sh
docqet check --changed --base "origin/$BASE_BRANCH"
docqet kit check     # the kit committed is the one this docqet carries
```
