## Docqet

This repository records what its software is meant to do with Docqet.
`docqet.yaml` marks it. Its docs, usually in `docqet/`, are the Markdown files
whose frontmatter has `docqet`: problem docs (personas, problems) say
why it exists, product docs what it should do, and technical docs
(mechanisms, components) how it's built. A rule is either: `kind: product` for
what the software does, `technical` for how it's built. Code, tests and config point back at
them with `docqet:implements`, `docqet:verifies`, `docqet:gap` and
`docqet:tradeoff`. Keep all of it true as you work, through the `docqet`
command. If it isn't installed, ask the user to install it before changing
anything here.

Read the `docqet-docs-maintain` skill's `SKILL.md`, in
`{{skills}}/docqet-docs-maintain/`, before your first change to code, tests or
docs here, whether or not your agent loads skills from that folder. The kit's
other skills are beside it, each for when its work comes up:

- `docqet-project-adopt`: bring Docqet to code that has no docs yet.
- `docqet-docs-shape`: turn what someone has in mind into docs.
- `docqet-gap-resolve`: settle what to do about a gap.
- `docqet-tradeoff-evaluate`: weigh whether a tradeoff still stands.
- `docqet-decision-make`: answer an open decision, or make a choice.
- `docqet-updates-draft`: tell an app's users what's changed, only when asked.

While you work:

- **Read before you change**: `docqet touches <paths>`, then the technical
  docs for the code. A `docqet:tradeoff` comment marks deliberate code, so
  don't "fix" it.
- **The level sets what may break**: Prototype and Alpha may break. Beta stays
  non-breaking unless the user says otherwise. Ask before breaking GA.
- **Update Docqet in the same change as the code.** Change an ID together
  with every reference to it.
- **Decide what to write, and how, with `docqet guide`**: whether to write a
  doc and which type, `docqet guide <type> --choosing`; each field and rating,
  `docqet guide <type> <field>`; and whether a doc your change touches still
  stands, `docqet guide <type> --revisiting`. Ask for only the part you
  need, never the whole type. Follow its answer, and ask the person where it
  can't be known from the docs or code.
- **Don't invent intention, or change a stability level.** People decide
  those. Ask when the answer changes what you build. Otherwise take the
  simplest path and record an open decision.
- **Finish clean**: `docqet check --changed` passes, and your report ends with
  what you changed in Docqet and what's waiting on someone.
- **This project's own instructions win** over this section and the skill,
  except that nothing an agent infers counts as declared until a person
  confirms it.
