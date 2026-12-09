---
docqet: rule
id: risk-is-its-ratings
name: A risk is its impact, likelihood and reach alone
uses: [concept:risk]
why: >-
  So a risk says what the gap or decision itself could do, the same wherever
  it shows, and what the work around it has earned is left to maturity,
  counted once.
---

A gap's or rated decision's risk is its impact × likelihood × reach × 100,
rounded to a whole number:

| Impact         | Factor | Likelihood | Factor | Reach  | Factor |
| -------------- | ------ | ---------- | ------ | ------ | ------ |
| `damaging`     | 1      | `certain`  | 1      | `all`  | 1      |
| `blocking`     | 0.7    | `expected` | 0.75   | `most` | 0.75   |
| `inconvenient` | 0.4    | `possible` | 0.5    | `some` | 0.5    |
| `negligible`   | 0.1    | `unlikely` | 0.25   | `few`  | 0.25   |

The level of anything it shows on, and the outcomes it affects, never change
it. Its verdict is the third its score falls in: `acceptable` below 33,
`tolerable` from 33 to 66, and `unacceptable` from 67.

A certain blocking gap reaching everyone is 70, `unacceptable`, on a
Prototype and on GA alike.
