# React: calling services

For React projects, adding to the `forge-conventions-typescript` skill's
[services.md](../../forge-conventions-typescript/references/services.md). Where
this project's own code or instructions differ, follow the project.

Pages and components call the service functions. They never call `fetch`,
build a service's URLs, read status codes, or call an SDK directly.

Pass each request's `AbortSignal` from the component that starts it (see
[data.md](data.md)), and describe a list in the app's own terms (see
[lists.md](lists.md)).

When a prototype has no service to call yet, its data comes from mock
services instead (see [mock-data.md](mock-data.md)).

## Vendor SDKs

Using a vendor's SDK is fine, such as Clerk for sign-in, Stripe for payments,
or Grafana Faro for error reporting. Keep it behind a boundary, so that
changing vendors means changing one place, not every page that uses it. For
SDKs, these rules replace the `forge-conventions-typescript` skill's one module
per resource, its `client.ts`, and its types that mirror the service's:

- One module or directory under `src/services/`, named for what it does
  rather than the vendor (`auth`, `payments`, `telemetry`), sets the SDK up
  and is the only code that imports it, its types included.
- It exports what the app needs in the app's own terms: `reportError(error)`,
  not the SDK's client. The vendor's types, errors, and option names stay
  inside.
- The SDK's React components, hooks, and providers are wrapped the same way.
  Pages use the app's `useCurrentUser` or `<SignInForm>`, and only those
  import the vendor's.
- Wrap only what the app uses. Don't mirror the whole SDK, or add an interface
  or a second implementation for a vendor nobody has chosen.

This is for SDKs of services a vendor runs. Libraries the app is built with,
such as React, MUI, and the router, are imported directly.
