# Annotations

An annotation is a comment in code, tests or config that ties a place in the
repository to Docqet, in whatever comment syntax the file uses:

```text
docqet:<verb> <type>:<id> [<type>:<id> ...]
```

| Verb         | Says                                                               | Names                                                             |
| ------------ | ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `implements` | This place makes it so                                             | `rule:`, `capability:`, `mechanism:`, `component:`, `constraint:` |
| `verifies`   | This place checks that it holds, works or is kept to               | `rule:`, `capability:`, `mechanism:`, `component:`, `constraint:` |
| `gap`        | A known gap shows here, in place of a bare TODO                    | `gap:`, such as `gap:clashes-logged-as-unknown`                   |
| `tradeoff`   | This is deliberate, though it may look wrong, so nobody "fixes" it | `tradeoff:`, such as `tradeoff:constraint-not-lock`               |

```sql
  -- docqet:implements rule:no-double-booking component:bookings
  -- docqet:tradeoff tradeoff:constraint-not-lock
  EXCLUDE USING gist (room_id WITH =, nights WITH &&) WHERE (status <> 'cancelled')
```

Whether a place gets one, which, where it goes, and whether one is still
true are the guide's, as for a doc:

| When                                                     | Run                                    |
| -------------------------------------------------------- | -------------------------------------- |
| You wrote code that may implement or verify something    | `docqet guide annotation --choosing`   |
| Placing one                                              | `docqet guide annotation --writing`    |
| You moved, deleted or changed annotated code, or an ID   | `docqet guide annotation --revisiting` |
| What one verb means                                      | `docqet guide annotation/<verb>`       |

`docqet check` catches an annotation naming something that doesn't exist. It
can't catch one that's missing, or one left on code that's no longer about
what it names, so revisit every annotation on code you change.
`docqet touches <file>` shows what each annotation in a file names, and where
it lands, so you can see it's on what you meant.
