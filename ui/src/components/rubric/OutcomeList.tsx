import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { ListFilter, ListGroup, ListItem, ListOrder, RowContext } from "../list/Listing";
import { plural } from "../names";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import { StabilityMark } from "../stability/StabilityMark";
import { STANDING_COLORS, StandingMark, type Standing } from "../standing/StandingMark";
import { outcomeBearing, type DocqetState, type Level, type OutcomeBearing, type OutcomeDoc } from "../../state";

/*
 * What every list of expected outcomes shares, the rubric's page and a
 * quality's Outcomes tab: each outcome's row, how it stands across the
 * capabilities whose level expects it, the filter on that, and the orders
 * by level and least met.
 */

/*
 * Where an outcome stands across the capabilities whose level expects it, at
 * worst: one doesn't meet it, one falls short of it on purpose, one leaves
 * it open, every one meets it, or no capability showing is at a level that
 * expects it.
 */
export type Met = "gap" | "tradeoff" | "open" | "met" | "none";

export const MET_ORDER: Met[] = ["gap", "tradeoff", "open", "met", "none"];

export const MET: Record<Met, { name: string; says: string }> = {
  gap: { name: "Not met", says: "A gap says some capability that expects it doesn't meet it." },
  tradeoff: { name: "Not met, by choice", says: "A tradeoff says some capability that expects it falls short of it on purpose." },
  open: { name: "Open", says: "An open decision says whether some capability that expects it should meet it." },
  met: { name: "Met", says: "Every capability that expects it meets it, with evidence or on its level's word." },
  none: { name: "Expected by none", says: "No capability showing is at a level that expects it." },
};

export const MET_COLORS: Record<Met, string | ((t: Theme) => string)> = {
  gap: STANDING_COLORS.gap,
  tradeoff: STANDING_COLORS.tradeoff,
  open: STANDING_COLORS.open,
  met: STANDING_COLORS.evidence,
  none: "text.disabled",
};

/* An outcome with what bears on it, worked out once for the whole list, and its place in the rubric. */
export type OutcomeRow = { doc: OutcomeDoc; b: OutcomeBearing; met: Met; notMet: number; order: number };

function metOf(b: OutcomeBearing): Met {
  const s = new Set(b.expectedBy.map((e) => e.standing.standing));
  return s.has("gap") ? "gap" : s.has("tradeoff") ? "tradeoff" : s.has("open") ? "open" : b.expectedBy.length ? "met" : "none";
}

/* The outcomes as rows, in the order given, which is the rubric's. */
export const outcomeRows = (state: DocqetState, docs: OutcomeDoc[]): OutcomeRow[] =>
  docs.map((doc, order) => {
    const b = outcomeBearing(state, doc.outcome);
    return { doc, b, met: metOf(b), notMet: b.expectedBy.filter((e) => e.standing.standing === "gap").length, order };
  });

export const byRubric = (a: OutcomeRow, b: OutcomeRow) => a.order - b.order;

/* A filter value's name, with what it means on hover. */
export const said = (name: ReactNode, says: string) => (
  <Tooltip title={says} placement="right">
    <span>{name}</span>
  </Tooltip>
);

export const metFilter: ListFilter<OutcomeRow> = {
  id: "met",
  label: "Met",
  values: MET_ORDER,
  name: (v) => said(MET[v as Met].name, MET[v as Met].says),
  of: (r) => r.met,
};

/*
 * By the level that first expects each, under a band per level. `band` says
 * what a level's band shows, and `all` keeps a level with nothing in it,
 * saying so.
 */
export function levelOrder({
  band,
  all = false,
}: {
  band: (level: Level) => Pick<ListGroup<OutcomeRow>, "head" | "figure" | "empty">;
  all?: boolean;
}): ListOrder<OutcomeRow, ListGroup<OutcomeRow>> {
  return {
    id: "level",
    name: "Level",
    note: "By the level that first expects each. A level keeps what the ones below it expect, unless an outcome says a later level replaces it.",
    groups: (rows) =>
      STABILITY_LEVEL_IDS.flatMap((l) => {
        const here = rows.filter((r) => r.doc.outcome.level === l);
        return here.length || all ? [{ key: l, here: l, rows: here, ...band(l) }] : [];
      }),
  };
}

export const leastMetOrder: ListOrder<OutcomeRow, ListGroup<OutcomeRow>> = {
  id: "least-met",
  name: "Least met first",
  note: "Those the most capabilities don't meet first, then those not met by choice, then open ones.",
  sort: (a, b) => MET_ORDER.indexOf(a.met) - MET_ORDER.indexOf(b.met) || b.notMet - a.notMet || byRubric(a, b),
};

/* The lead's and figure's widths, the same on every list of outcomes. */
export const OUTCOME_LEAD = 44;
export const OUTCOME_FIGURE = 170;

/* The mark for how an outcome stands: met with evidence only where every capability's is. */
function standingOf(r: OutcomeRow): Standing {
  if (r.met === "met") return r.b.expectedBy.some((e) => e.standing.standing === "trust") ? "trust" : "evidence";
  return r.met === "none" ? "not-expected" : r.met;
}

/*
 * An outcome's row: what it expects, and, where a later level replaces it,
 * through which level; its quality, unless it's under that quality's band,
 * and how many ways it might be met are written down; and how many of the
 * capabilities whose level expects it meet it, with its known gaps. Its lead
 * is the level that first expects it, or, under that level's band, how it
 * stands.
 */
export function outcomeItem(r: OutcomeRow, at: RowContext): ListItem {
  const { outcome, quality } = r.doc;
  const ways = outcome.implementation.length;
  const meta = [at.here === quality.id ? null : quality.name, ways ? plural(ways, "way it might look", "ways it might look") : null]
    .filter(Boolean)
    .join(" · ");
  return {
    lead:
      at.here === outcome.level ? (
        <StandingMark standing={standingOf(r)} label={MET[r.met].name} />
      ) : (
        <StabilityMark level={outcome.level} size="short" statement={false} />
      ),
    title: r.doc.name,
    tags: outcome.until ? (
      <Box component="span" sx={{ fontSize: 11, fontWeight: 650, color: "primary.main", whiteSpace: "nowrap" }}>
        Through {STABILITY[outcome.until].name}
      </Box>
    ) : undefined,
    meta: meta || undefined,
    figure: <MetWords row={r} />,
  };
}

/* How many of the capabilities that expect it meet it, at the right of its row, then its known gaps; what isn't met in a gap's amber. */
function MetWords({ row }: { row: OutcomeRow }) {
  const { b, met, notMet } = row;
  const n = b.expectedBy.length;
  const count = (s: string) => b.expectedBy.filter((e) => e.standing.standing === s).length;
  const words =
    met === "gap"
      ? `Not met by ${notMet} of ${n}`
      : met === "tradeoff"
        ? `Short by choice for ${count("tradeoff")} of ${n}`
        : met === "open"
          ? `Open for ${count("open")} of ${n}`
          : met === "met"
            ? `Met by ${n === 1 ? "the 1" : `all ${n}`}`
            : "Expected by none";
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      <Box component="span" sx={met === "gap" ? { color: "warning.main", fontWeight: 600 } : { color: met === "none" ? "text.disabled" : "text.secondary" }}>
        {words}
      </Box>
      {b.gaps.length ? (
        <Box component="span" sx={{ color: "warning.main" }}>
          {plural(b.gaps.length, "known gap", "known gaps")}
        </Box>
      ) : null}
    </Box>
  );
}
