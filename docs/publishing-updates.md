# Publishing updates when they're live

_[Updates](../docqet/features/updates.md) are a prototype, on only when the
server is started with `FEATURE_UPDATES_ENABLED=true`._

An app that deploys on every merge can have its updates publish themselves. It's
optional, and off until you add a step to your pipeline. Without it, someone
publishes each update by hand.

1. **Someone marks a draft**, with **Publish once it's live** in the UI, or
   `--when-live`. It has to name the commits that made the change.

   ```sh
   docqet updates draft "Split a bill between guests" --kind new --commit 4f2c9e1 --when-live
   ```

2. **Your pipeline says what's live**, after the deploy succeeds:

   ```sh
   docqet updates publish --live <the commit deployed>
   ```

It publishes each marked draft of this project whose commits are all in that
commit's history, and says which still wait, and for what. See what it would do
with `--dry-run`.

- **An update in a release is never published this way.** Publish the release by
  hand.
- **What's live is up to you.** Put the step after the production deploy, a
  trial with a few users or an approval, and leave it out of staging.
- **A failed deploy publishes nothing.** The next one that succeeds catches up,
  and running it twice is harmless.
- **Rolling back takes nothing back.** Use `docqet updates take-back <id>`. It
  stays a draft until it's published by hand or marked again.
- **A squash or rebase merge replaces a change's commits.** An update that names
  the old ones waits until it names the new ones instead, which you can change
  in the UI. How to make this easier is
  [still open](../docqet/decisions/commits-a-merge-replaced.md).

## In GitHub Actions

Run it as a job of its own, so a problem with it never fails the deploy. The
token is the one [`docqet apply` uses](authentication.md#sending-states-from-ci),
and the server needs a rule that lets this workflow in.

```yaml
publish-updates:
  needs: deploy # your deploy job: this runs only when it succeeds
  runs-on: ubuntu-latest
  permissions:
    contents: read
    id-token: write # lets the job mint an OIDC token
  steps:
    - uses: actions/checkout@v4
      with:
        ref: ${{ github.sha }} # the commit deployed
        fetch-depth: 0 # the whole history, to find each update's commits
    - uses: actions/setup-go@v5
      with:
        go-version: "1.26"
    - run: go install github.com/docqet/docqet/api/cmd/docqet@latest
    - env:
        DOCQET_SERVER: https://docqet.example.com
      run: |
        export DOCQET_TOKEN=$(curl -sSf -H "Authorization: Bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
          "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=$DOCQET_SERVER" | jq -r .value)
        docqet updates publish --live HEAD
```
