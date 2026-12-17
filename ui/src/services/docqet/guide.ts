import { getOne } from "./client";

/*
 * Docqet's guide: what its words mean, and how to choose, write and revisit
 * each doc. It's built into docqet, the same for every product, so it isn't
 * read through a product. As api/internal/handlers/http/guide.go serves it.
 * docqet:implements capability:look-up-a-docqet-word capability:decide-what-to-write
 */

/* Something to write, and, where given, what's often written instead and why. */
export type GuideExample = { right: string; wrong?: string; why?: string };

/*
 * One step of choosing or revisiting. `ask` is a yes-or-no question; a yes
 * leads to `instead` (a doc type or group's ID, or "nothing"), sets `value`,
 * and says what to `do`. `otherwise` ends a list: a doc's ID, a value, or
 * "nothing". A step with `value` and no `ask` asks whether that value's
 * summary holds. In a doc's `namedBy`, a yes adds the doc to the link fields
 * `to` names, as `<type>.<field>`, such as `capability.follows`.
 */
export type GuideStep = {
  ask?: string;
  otherwise?: string;
  instead?: string;
  value?: string;
  do?: string;
  why?: string;
  examples?: GuideExample[];
  to?: string[];
};

/* One of the values a term for a field takes, referred to as `term/value`, such as `impact/blocking`. */
export type GuideValue = { id: string; name: string; summary: string; expanded?: string; example?: string };

/* How to write one field, and, for one with values, how to choose them and when to revisit them. */
export type GuideField = {
  name: string;
  /* The term for the field, whose values it takes. */
  term?: string;
  writing?: string;
  examples?: GuideExample[];
  choosing?: GuideStep[];
  revisiting?: GuideStep[];
  values?: GuideValue[];
};

/* Whose words to use, from every doc's, a group's or the doc type's own: `from` is "every doc", or that group's or type's ID, and a group's `kind` the kind of gap, tradeoff or decision it's for. */
export type GuideProse = { from: string; kind?: "product" | "technical"; text: string; examples?: GuideExample[] };

/*
 * How to decide about a doc type or a group of them, with every level it
 * inherits from already applied. A group has `includes`, and no prose,
 * fields, body or revisiting of its own.
 */
export type GuideDoc = {
  id: string;
  includes?: string[];
  choosing: GuideStep[] | null;
  prose?: GuideProse[] | null;
  /* In the order they're written. */
  fields?: GuideField[] | null;
  body?: { writing?: string; examples?: GuideExample[] } | null;
  /* How docs link, which holds for every doc type. */
  links?: string;
  /* Which other docs should link to it once it's written. */
  namedBy?: GuideStep[] | null;
  revisiting?: GuideStep[] | null;
};

/*
 * One of Docqet's words. `summary` is one sentence; `expanded` is Markdown
 * whose links are `[text](id)`, to a term's ID or `term/value`. `within` is
 * the ID of the term it's part of.
 */
export type GuideTerm = {
  id: string;
  name: string;
  summary: string;
  within?: string;
  expanded?: string;
  example?: string;
  see?: string[];
  values?: GuideValue[];
  doc?: GuideDoc;
};

/* One of the guide's sections, with its terms' IDs in order. */
export type GuideCategory = { id: string; name: string; ids: string[] };

/* The whole guide: where choosing what to write starts, the terms by category, and every term by ID. */
export type GuideResource = { choosing: GuideStep[]; categories: GuideCategory[]; terms: Record<string, GuideTerm> };

/*
 * The guide. It doesn't change while the server runs, so it's read once a
 * page load and shared. A read that fails isn't kept, so the next call reads
 * again. It isn't cancellable, since every caller shares the one read.
 */
let read: Promise<GuideResource> | null = null;
export function getGuide(): Promise<GuideResource> {
  read ??= getOne<GuideResource>("/guide").catch((e: unknown) => {
    read = null;
    throw e;
  });
  return read;
}
