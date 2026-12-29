---
docqet: decision
id: commit-messages-on-the-server
name: Commit messages on the server
kind: product
on: [capability:see-a-parts-changes]
question: >-
  Does the server keep commit messages, so people who don't use git can see a
  part's changes, or are they only ever read from the repository?
---

- **The server keeps them**: product owners and support see the changes too,
  but messages can hold client details that would then leave the repository.
- **Only from the repository**: nothing leaves it, but only people with the
  code can see a part's changes.
