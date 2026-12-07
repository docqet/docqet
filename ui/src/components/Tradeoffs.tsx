import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { Excerpt, plainText } from "./markdown/Markdown";
import { capabilitiesOn } from "./structure";
import { tradeoffHref } from "./Fields";
import { OnLinks, onShown } from "./SubjectLink";
import { Listing, type ListFilter, type ListItem, type RowContext } from "./list/Listing";
import { SIDES, SIDE_NAMES, type Side } from "../routes";
import { type Doc, type DocqetState, type Tradeoff } from "../state";

/*
 * Tradeoffs as a list, the same on the Tradeoffs page and on a doc page's
 * tab, since each is read for what was chosen and what it gave up: its
 * kind at the left, what was chosen, marked where an open decision has
 * reopened it, its drawback, and what it's on, less the group it's under
 * and the page it's shown on.
 */

/* A tradeoff's kind, in words: "Product" or "Technical". */
export const tradeoffKind = (t: Tradeoff) => SIDE_NAMES[t.kind];

/* A list item's kind, quietly. */
const kindSx: SystemStyleObject<Theme> = { fontSize: 11, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "text.disabled" };

/* The lead's width, the same on every list of tradeoffs. */
export const TRADEOFF_LEAD = 84;

/* One tradeoff as a list item. `here` is the doc whose page it's on, left out of what it's on. */
export const tradeoffItem =
  (state: DocqetState, here?: Doc) =>
  (t: Tradeoff, at: RowContext): ListItem => {
    const on = t.on.filter((ref) => ref !== at.here);
    return {
      lead: (
        <Box component="span" sx={kindSx}>
          {tradeoffKind(t)}
        </Box>
      ),
      title: <Excerpt text={t.name} lines={{ xs: 3, sm: 1 }} />,
      tip: plainText(t.description),
      tags: t.decisions.length ? (
        <Box component="span" sx={{ fontSize: 11, fontWeight: 600, color: "primary.main" }}>
          Reopened
        </Box>
      ) : undefined,
      body: <Excerpt text={t.drawback} lines={2} />,
      meta: onShown(state, on, here).length ? (
        <>
          {"On "}
          <OnLinks state={state} on={on} here={here} quiet />
        </>
      ) : undefined,
    };
  };

/* What a search matches: what was chosen, what it says, its drawback and benefit, and what it's on. */
export const tradeoffText = (state: DocqetState) => (t: Tradeoff) => {
  const on = capabilitiesOn(state, t.on).map((c) => c.name);
  return [t.name, t.id, t.description, t.drawback, t.benefit ?? "", ...on].map(plainText).join(" ");
};

/* Filtering by kind, by whether an open decision has reopened it, and by whether its benefit is written down. */
export const TRADEOFF_FILTERS: ListFilter<Tradeoff>[] = [
  { id: "kind", label: "Kind", values: SIDES, name: (v) => SIDE_NAMES[v as Side], of: (t) => t.kind },
  {
    id: "standing",
    label: "Standing",
    values: ["reopened", "settled"],
    name: (v) => (v === "reopened" ? "Reopened" : "Settled"),
    of: (t) => (t.decisions.length ? "reopened" : "settled"),
  },
  {
    id: "benefit",
    label: "Benefit",
    values: ["written", "missing"],
    name: (v) => (v === "written" ? "Written down" : "Not written down"),
    of: (t) => (t.benefit ? "written" : "missing"),
  },
];

/* Tradeoffs on a doc page's tab, as on the Tradeoffs page, in the order given. The tab's section says what they are, so the list has no title of its own. */
export function TradeoffList({ state, tradeoffs, here }: { state: DocqetState; tradeoffs: Tradeoff[]; here: Doc }) {
  return (
    <Listing
      rows={tradeoffs}
      rowKey={(t) => t.id}
      href={tradeoffHref}
      of={{ one: "tradeoff", many: "tradeoffs" }}
      title={null}
      search={tradeoffText(state)}
      filters={TRADEOFF_FILTERS}
      item={tradeoffItem(state, here)}
      leadWidth={TRADEOFF_LEAD}
      empty="No tradeoffs written down."
    />
  );
}
