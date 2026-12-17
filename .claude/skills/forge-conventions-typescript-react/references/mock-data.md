# React: mock data for prototypes

For React projects. Where this project's own code or instructions differ,
follow the project.

A prototype that's only mocked up, with no external service behind it, gets
its data from mock services: local modules that look like real services to the
pages, and return data from local files. Use them only at the Prototype level,
and only for data that has no service to call yet. Data that has one comes
from it, as [services.md](services.md) describes, even in the same prototype.

## Layout

```text
src/services/mock/
├── data/                    # the mock data, one JSON file per resource
│   ├── appointments.json
│   └── customers.json
├── appointments.ts          # service module: listAppointments, getAppointment, ...
├── customers.ts             # service module: listCustomers, getCustomer, ...
└── delay.ts                 # the wait every service function shares
```

Appointments and customers are example resources.

- Each resource gets one service module and one data file, with the same name.
- The service module follows the `forge-conventions-typescript` skill's
  [services.md](../../forge-conventions-typescript/references/services.md): it
  declares the resource's types and exports `listAppointments`,
  `getAppointment`, and so on. Add only the operations the prototype uses.
- The data file is JSON, shaped like the response a real API would send, so
  it can't hold anything an API couldn't, such as a `Date` or `undefined`.
  Dates are ISO 8601 strings.
- The service module applies its type to the imported data, as it would to a
  response: `appointments as Appointment[]`. The compiler doesn't fully check
  that, so make sure the data matches the type, such as its status values.
- Only the service module imports its data file. Pages and components call the
  service, and never import mock data or hard-code it themselves.

## Act like a real service

Pages are written as they would be for a real service, so they don't change
when one replaces the mock:

- Every function is async, takes an optional `AbortSignal`, and rejects when
  it's aborted.
- Every function waits about 400 ms before answering, through one small helper
  in `src/services/mock/delay.ts`, so loading states can be seen.
- A list function does the searching, filtering, sorting, and paging itself.
  The page still only describes what it wants (see [lists.md](lists.md)).
- Creating, updating, and deleting change a copy of the data in memory, so the
  change shows up everywhere until the page is reloaded.
- Getting a record that doesn't exist throws, so the page's not-found state
  works.

Keep it to that. Don't add a mock server, a request interceptor such as MSW, a
data generation library, or a flag that switches between mock and real.

## The data

- Make it up. Never copy real client data, even with the names changed.
- Make it realistic enough to judge the design by: believable names, dates and
  amounts, every status the screens show, a long name, and a missing optional
  value. Give a paginated list more than one page of records.
- Use the same IDs across files, so a record's links to others work.

## Say what's mocked

When you report the work, name what's mocked and that changes are lost on
reload. With Docqet, propose a gap on the capability that says so.
`forge-test-qa` accepts a mock only when the user or a gap or tradeoff names
it.

## Replacing a mock

When a resource gets a real service, or before its capability moves past
Prototype:

1. Add the real module, such as `src/services/acme/appointments.ts`, with the
   same function names where they fit, and types that mirror the real service.
2. Point the pages' imports at it, and fix what the compiler finds.
3. Delete the mock module and its data file, and `src/services/mock/` once
   it's empty.

Go one resource at a time. Don't keep the mock as a fallback.
