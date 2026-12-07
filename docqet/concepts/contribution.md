---
docqet: concept
id: contribution
name: Contribution
description: >-
  What one project of a product says about its part of a capability another
  project declares, as a doc of its own, with a body and nothing else.
confused-with:
  - concept: "concept:capability"
    summary: >-
      the result of value itself, declared once with its name, links and level. A contribution adds to one and changes none of that.
  - concept: "concept:annotation"
    summary: >-
      a comment in code naming the doc it builds or tests. A project annotates another project's capability without a contribution, and its places become the capability's evidence.
  - concept: "concept:gap"
    summary: >-
      something missing from a capability. A project whose part falls short of the capability's level writes a gap on it, beside its contribution.
---

Every product doc is declared in one [project](project.md) of a
[product](product.md). When others build part of a capability, each says what
its part is with a contribution, in its own repository, rather than declaring
the capability again. Readers show the declaration, then each contribution,
labelled with its project.

Hotel Bookings declares check-out, which is GA. Hotel Billing settles the
guest's bill as they leave, so it contributes its part to check-out, and
annotates the code that does it.

- **Only a capability takes one.** Other product docs are said once, by the
  project that declares them, and any project links to them by ID.
- **It has no ID, name, description, links or level.** Those are the
  capability's, so they're only written where it's declared. A contribution
  that needs another link, such as a rule its part follows, asks the declaring
  project to add it.
- **A project contributes once to a capability**, and never to one it
  declares itself.
- **Its part's shortfalls are [gaps](gap.md).** The capability's level is
  the product's promise. Where a project's part doesn't meet it yet, that
  project writes a gap on the capability, beside its contribution.
- **Its evidence is its annotations.** A project's `docqet:implements` and
  `docqet:verifies` for the capability are the capability's evidence,
  labelled with the project, whether or not it writes a contribution.

## How it's written

Hotel Billing's
[`contributions/check-out.md`](../../examples/hotel-billing/docqet/contributions/check-out.md):

```markdown
---
docqet: contribution
to: capability:check-out
---

The billing service settles the guest's bill as they leave, so nothing is left
owing once they've gone.

## Includes

- Clerks see a departing guest's bill, with every night and charge on it.
- Clerks take payment for the balance, and close the bill.
```

- **`to`** is the capability it's to, as a reference. Required.
- **The body** says the project's part, in the capability's own sections
  where they fit. It can't be empty.

A project's own `docqet check` can't see the capability, so it doesn't check
`to`. `docqet check --product` does, with an `unknown-id` when no project of
the product declares it.
