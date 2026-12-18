import Box from "@mui/material/Box";
import { RULE_STANDING_LABELS } from "../names";
import { DocLink } from "../indexParts";
import { StandingMark } from "../standing/StandingMark";
import type { ListFilter, ListGroup, ListOrder } from "../list/Listing";
import type { Gap, RuleStanding } from "../../state";

/* What every list of what follows a rule shares: filtering and grouping by how each holds to it, and the gaps that say it doesn't yet. */

/* Those not held first, since they're what's left to do. */
const HELD: RuleStanding[] = ["gap", "trust", "evidence"];
const HELD_NAMES: Record<string, string> = { gap: "Not yet", trust: "On trust", evidence: "With evidence" };

export const heldRank = (s: RuleStanding | undefined) => (s ? HELD.indexOf(s) : HELD.length);

export const heldFilter = <T,>(of: (row: T) => RuleStanding | undefined): ListFilter<T> => ({
  id: "held",
  label: "Held",
  values: HELD,
  name: (v) => HELD_NAMES[v],
  of: (row) => of(row) ?? "none",
});

/* A band's heading: how what's under it is held, with its mark. */
const StandingHead = ({ standing }: { standing: RuleStanding }) => (
  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1, "& .sc-standing": { mt: 0 } }}>
    <StandingMark standing={standing} label={RULE_STANDING_LABELS[standing]} />
    {RULE_STANDING_LABELS[standing]}
  </Box>
);

/* Under how each is held, not held first, then as `sort` says. */
export const heldOrder = <T,>(of: (row: T) => RuleStanding | undefined, sort: (a: T, b: T) => number): ListOrder<T, ListGroup<T>> => ({
  id: "held",
  name: "How it's held",
  note: "Under how each is held: not held yet first, then on trust, then with evidence.",
  groups: (rows) =>
    HELD.flatMap((s) => {
      const these = rows.filter((r) => of(r) === s).sort(sort);
      return these.length ? [{ key: s, head: <StandingHead standing={s} />, rows: these, here: "held" }] : [];
    }),
});

/* The gaps that say a rule isn't held yet, by name, each a link to its page. */
export function GapLinks({ gaps }: { gaps: Gap[] }) {
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.5, minWidth: 0 }}>
      {gaps.map((g) => (
        <DocLink key={g.id} kind="gap" id={g.id} name={g.name} sx={{ maxWidth: "100%", fontSize: 13, fontWeight: 500 }} />
      ))}
    </Box>
  );
}
