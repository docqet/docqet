# Go HTTP: mapping errors in handlers

For Go HTTP APIs, adding to the `forge-conventions-go` skill's
[errors.md](../../forge-conventions-go/references/errors.md). Where this
project's own code or instructions differ, follow the project.

- Each resource has a `writeXError(w, r, msg, err)` that uses an `errors.Is`
  switch to map each sentinel to a status and a client-safe message.
- The default case is a 500 with a generic message, and the real cause is
  logged.
- Every 5xx goes through one helper, which makes it a `499` when the caller
  canceled a read: `r.Method == http.MethodGet && errors.Is(r.Context().Err(),
  context.Canceled)`. Middleware that answers a 5xx itself, such as
  authentication, makes the same check.
- Check the request's own context, not the error. A canceled query can come back
  as `sql.ErrTxDone` or an i/o timeout, and a `context.Canceled` error can come
  from a call the app canceled itself. Never check a context derived from the
  request's, such as one with a timeout.
