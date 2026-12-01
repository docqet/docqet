import Box from "@mui/material/Box";
import { MiniCount, faintSx } from "../indexParts";
import { readinessColor } from "../Readiness";
import { ExposureMark, RiskScore } from "../risk/RiskScore";
import { READINESS_BANDS, isExposed, readyShare, type DecisionSpread, type Exposure, type Gap, type Readiness, type RiskAcross } from "../../state";
import type { ListFilter } from "./controls";
import type { SpreadPart } from "./ListPage";
import { listHref } from "./controls";

/*
 * Cells and figures more than one list shares. Exposure, or a technical
 * doc's risk, has a column of its own, apart from the counts of what's
 * open, so each reads down its own column.
 */

/* Exposure in its own column: its ring, opening how it's worked out; "None" with nothing exposed, faint. */
export function ExposureCell({ of, exposure, risk, decisions }: { of: string; exposure: Exposure; risk: RiskAcross<Gap>; decisions: DecisionSpread }) {
  if (!isExposed(exposure, risk, decisions) || !exposure.band)
    return (
      <Box component="span" sx={faintSx}>
        None
      </Box>
    );
  return <ExposureMark exposure={exposure} risk={risk} decisions={decisions} of={of} />;
}

/* The risk across some gaps in its own column, for what has no capabilities of its own to be exposed, such as a component: the highest, opening how they spread; "None" with none rated. */
export function RiskCell({ risk, of }: { risk: RiskAcross<Gap>; of: string }) {
  if (!risk.items.length)
    return (
      <Box component="span" sx={faintSx}>
        None
      </Box>
    );
  return <RiskScore risk={risk} of={of} />;
}

/* How many gaps and open decisions, each as its mark and the number, naming it on hover; "None" with neither. Their risk is in a column of its own. */
export function OpenCell({ gaps, decisions = 0, kind }: { gaps: number; decisions?: number; kind: "product-gap" | "technical-gap" | "gap" }) {
  if (!gaps && !decisions)
    return (
      <Box component="span" sx={faintSx}>
        None
      </Box>
    );
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1.25, whiteSpace: "nowrap" }}>
      <MiniCount kind={kind} n={gaps} />
      <MiniCount kind="decision" n={decisions} />
    </Box>
  );
}

/* A readiness's band as a filter value: its name in lowercase, or "none" with nothing started. */
export const readinessValue = (r: Readiness) => r.band?.name.toLowerCase() ?? "none";

const BAND_IDS = READINESS_BANDS.map((b) => b.name.toLowerCase());

/* Filtering by readiness's band, least ready first, then those with nothing started. */
export function readinessFilter<T>(of: (row: T) => Readiness): ListFilter<T> {
  return {
    id: "readiness",
    label: "Readiness",
    values: [...BAND_IDS, "none"],
    optional: ["none"],
    name: (v) => (v === "none" ? "Not started" : READINESS_BANDS[BAND_IDS.indexOf(v)].name),
    of: (row) => readinessValue(of(row)),
  };
}

/* How some readinesses spread across the bands, least ready first, then not started, each opening its filter. */
export function readinessParts(readinesses: Readiness[], prefix?: string): SpreadPart[] {
  const parts: SpreadPart[] = READINESS_BANDS.map((b, i) => ({
    key: BAND_IDS[i],
    name: b.name.toLowerCase(),
    n: readinesses.filter((r) => r.band?.name === b.name).length,
    color: readinessColor(b.from + 12.5),
    href: listHref(prefix, { readiness: BAND_IDS[i] }),
  }));
  return [
    ...parts,
    {
      key: "none",
      name: "not started",
      n: readinesses.filter((r) => r.percent === null).length,
      color: "text.disabled",
      href: listHref(prefix, { readiness: "none" }),
    },
  ];
}

/* Least ready first, those with nothing started before all, then by name. */
export const byReadiness =
  <T extends { name: string }>(readinessOf: (row: T) => Readiness) =>
  (a: T, b: T) =>
    (readyShare(readinessOf(a)) ?? -1) - (readyShare(readinessOf(b)) ?? -1) || a.name.localeCompare(b.name);

/* The least ready of some rows that have something started, or null. */
export function leastReady<T extends { name: string }>(rows: T[], readinessOf: (row: T) => Readiness): T | null {
  const started = rows.filter((r) => readinessOf(r).percent !== null);
  return [...started].sort(byReadiness(readinessOf))[0] ?? null;
}
