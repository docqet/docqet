import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { CapabilityStability } from "../CapabilityLabel";
import { Excerpt } from "../markdown/Markdown";
import { IMPACT_NAMES, ImpactBadge, JudgementBadge, LIKELIHOOD_NAMES, PartTag, REACH_NAMES, RiskPartIcon } from "./ImpactBadge";
import { GapRiskMark, RiskBars, VERDICT_NAMES } from "./RiskScore";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import { OnLinks, SubjectLink } from "../SubjectLink";
import { STRUCTURE_KINDS, STRUCTURE_NAMES, StructureHead, byStructure, capabilitiesOfSubject } from "../structure";
import type { ListColumn, ListFilter, ListGroup, ListOrder } from "../list/Listing";
import type { SpreadPart } from "../list/ListPage";
import { listHref } from "../list/controls";
import {
  IMPACTS,
  LIKELIHOODS,
  REACHES,
  VERDICTS,
  type DocqetState,
  type Impact,
  type Level,
  type Likelihood,
  type Reach,
  type Risk,
  type RiskOn,
  type Verdict,
  refParts,
} from "../../state";

/*
 * What lists of things that carry risk, gaps and open decisions, share: a
 * row for each with every part of its risk where it scores highest, filters
 * by each part of the risk model, its verdict, impact, likelihood, reach,
 * stability and whether it breaks a claim, and by kind, and orders by any of
 * them, riskiest first within each, or by what each is on or for. Gaps are
 * a table, read to compare their risk; open decisions a list, read for
 * their questions. An open decision that isn't rated has no risk, so it's
 * "not rated" in each part, and comes last.
 */

const UNRATED = "unrated";
type Unrated = typeof UNRATED;

/* One row: every part of its risk where it scores highest, what it is, and what it's on. */
export type RiskRow = {
  key: string;
  /* Its risk, or null for an open decision that isn't rated. */
  risk: Risk | null;
  /* Where it scores highest, or null where it's on no capability with a level. */
  on: RiskOn | null;
  /* Its score there; -1 when it isn't rated, so it orders last. */
  score: number;
  verdict: Verdict | Unrated;
  impact: Impact | Unrated;
  likelihood: Likelihood | Unrated;
  reach: Reach | Unrated;
  level: Level | null;
  claim: boolean;
  kind: "product" | "technical";
  /* The docs it's on, as references, such as `capability:room-booking`. */
  subjects: string[];
  /* What it says, in a few words, linked to where it's read in full, with more under it if there is. */
  name: string;
  detail?: string;
  href: string;
  tip: string;
  /* What a search matches. */
  text: string;
  /* Anything to show beside what it's on, such as a gap's initiatives. */
  aside?: ReactNode;
};

/* What a list is of, in words, and what its impact means. */
export type RiskListOf = { one: string; many: string; eyebrow: string };

/* Each part a row can be filtered or grouped by, with its values worst first, and the value a row has. */
const PARTS = {
  verdict: { label: "Risk", values: [...VERDICTS, UNRATED] as string[], of: (r: RiskRow) => r.verdict },
  impact: { label: "Impact", values: [...IMPACTS, UNRATED] as string[], of: (r: RiskRow) => r.impact },
  likelihood: { label: "Likelihood", values: [...LIKELIHOODS, UNRATED] as string[], of: (r: RiskRow) => r.likelihood },
  reach: { label: "Reach", values: [...REACHES, UNRATED] as string[], of: (r: RiskRow) => r.reach },
  stability: { label: "Stability", values: [...[...STABILITY_LEVEL_IDS].reverse(), "none"] as string[], of: (r: RiskRow) => r.level ?? "none" },
  claim: { label: "Claim", values: ["breaks", "keeps"], of: (r: RiskRow) => (r.claim ? "breaks" : "keeps") },
  kind: { label: "Kind", values: ["product", "technical"], of: (r: RiskRow) => r.kind },
} as const;

type PartId = keyof typeof PARTS;
const PART_IDS = Object.keys(PARTS) as PartId[];

/* What each value of a part is called. */
function valueName(part: PartId, value: string): string {
  if (value === UNRATED) return "Not rated";
  if (part === "stability" && value === "none") return "No level";
  switch (part) {
    case "verdict":
      return VERDICT_NAMES[value as Verdict].name;
    case "impact":
      return IMPACT_NAMES[value as keyof typeof IMPACT_NAMES].name;
    case "likelihood":
      return LIKELIHOOD_NAMES[value as keyof typeof LIKELIHOOD_NAMES].name;
    case "reach":
      return REACH_NAMES[value as keyof typeof REACH_NAMES].name;
    case "stability":
      return STABILITY[value as Level].name;
    case "claim":
      return value === "breaks" ? "Breaks a claim" : "Keeps its claims";
    case "kind":
      return value === "product" ? "Product" : "Technical";
  }
}

/* Each verdict's color: unacceptable the alarm color, tolerable the soft yellow, and acceptable neutral, since it may rightly stay open for good. */
export const VERDICT_COLOR: Record<Verdict, string> = { unacceptable: "error.main", tolerable: "impact.inconvenient", acceptable: "text.disabled" };

/* A value in a filter's menu or a group's heading, in its color where it has one. */
function PartValue({ part, value }: { part: PartId; value: string }) {
  if (value === UNRATED) return <span>{valueName(part, value)}</span>;
  if (part === "verdict")
    return (
      /* Acceptable's name stays in the text's color, since its own is faint. */
      <Box
        component="span"
        sx={{
          flex: "none",
          display: "inline-flex",
          alignItems: "center",
          gap: 0.75,
          fontWeight: 650,
          lineHeight: "16px",
          whiteSpace: "nowrap",
          color: value === "acceptable" ? "text.primary" : VERDICT_COLOR[value as Verdict],
        }}
      >
        <RiskBars verdict={value as Verdict} size="small" />
        {valueName(part, value)}
      </Box>
    );
  if (part === "impact" || part === "likelihood" || part === "reach") return <PartTag part={part} value={value} />;
  if (part === "claim")
    return (
      <Box component="span" sx={value === "breaks" ? { fontWeight: 600, color: "warning.main" } : undefined}>
        {valueName(part, value)}
      </Box>
    );
  if (part === "stability" && value !== "none")
    return (
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
        <CapabilityStability level={value as Level} name={valueName(part, value)} focusable={false} />
        {valueName(part, value)}
      </Box>
    );
  return <span>{valueName(part, value)}</span>;
}

/* The filters, one for each part of the risk model, its kind and whether it breaks a claim. Not rated and no level are offered only where a row has them. */
export const RISK_FILTERS: ListFilter<RiskRow>[] = PART_IDS.map((id) => ({
  id,
  label: PARTS[id].label,
  icon: id === "impact" || id === "likelihood" || id === "reach" ? <RiskPartIcon part={id} size={14} /> : undefined,
  values: PARTS[id].values,
  optional: ["none", UNRATED],
  name: (v) => <PartValue part={id} value={v} />,
  of: PARTS[id].of,
}));

/* Rows riskiest first: by score, then by how much weight where they score highest. Unrated ones, at -1, come last. */
export const byRisk = (a: RiskRow, b: RiskRow) => b.score - a.score || (b.on?.weight ?? 0) - (a.on?.weight ?? 0);

/* The capabilities a row is on: where its risk shows, or, for an open decision that isn't rated, those the docs it's on cover. */
const capabilitiesOfRow = (state: DocqetState, r: RiskRow) =>
  r.risk?.on.length
    ? r.risk.on.map((o) => o.capability)
    : [...new Set(r.subjects.flatMap((ref) => capabilitiesOfSubject(state, refParts(ref).type, refParts(ref).id)))];

/* Rows grouped by what they're on, in the order they come, so rows in risk order give groups with the riskiest first. One on several docs is in each of their groups. */
function bySubjectOf(rows: RiskRow[]): { ref: string; rows: RiskRow[] }[] {
  const groups = new Map<string, RiskRow[]>();
  for (const r of rows)
    for (const ref of r.subjects) {
      if (!groups.has(ref)) groups.set(ref, []);
      groups.get(ref)!.push(r);
    }
  return [...groups].map(([ref, rows]) => ({ ref, rows }));
}

/*
 * How rows can be ordered: riskiest first, or grouped by a part of the risk
 * model, by what they're on, or by the area, feature, initiative or persona
 * they're for, riskiest first within each. `figure` is what a group of more
 * than one shows at its right, such as its gaps' risk, where the list has
 * one.
 */
export function riskOrders(state: DocqetState, figure?: (rows: RiskRow[]) => ReactNode): ListOrder<RiskRow, ListGroup<RiskRow>>[] {
  const withFigure = (g: ListGroup<RiskRow>): ListGroup<RiskRow> => ({ ...g, figure: figure && g.rows.length > 1 ? figure(g.rows) : undefined });
  const scoreNote = "Open a score to see how it's worked out.";
  const byPart = (part: PartId): ListOrder<RiskRow, ListGroup<RiskRow>> => ({
    id: part,
    name: PARTS[part].label,
    note: `By ${PARTS[part].label.toLowerCase()}, worst first, and riskiest first within each. ${scoreNote}`,
    groups: (rows) =>
      PARTS[part].values.flatMap((v) => {
        const these = [...rows].sort(byRisk).filter((r) => PARTS[part].of(r) === v);
        return these.length ? [withFigure({ key: v, head: <PartValue part={part} value={v} />, rows: these })] : [];
      }),
  });
  return [
    { id: "risk", name: "Riskiest first", note: `Riskiest first. ${scoreNote}`, sort: byRisk },
    byPart("verdict"),
    byPart("impact"),
    byPart("likelihood"),
    byPart("reach"),
    byPart("stability"),
    {
      id: "subject",
      name: "What it's on",
      note: `By what each is on, riskiest first within each. One on several shows under each.`,
      groups: (rows) =>
        bySubjectOf([...rows].sort(byRisk)).map((g) => {
          const { type, id } = refParts(g.ref);
          return withFigure({ key: g.ref, head: <SubjectLink state={state} type={type} id={id} withLevel />, rows: g.rows, here: g.ref });
        }),
    },
    ...STRUCTURE_KINDS.map((kind): ListOrder<RiskRow, ListGroup<RiskRow>> => ({
      id: kind,
      name: STRUCTURE_NAMES[kind].one,
      section: "What it's for",
      note: `By the ${STRUCTURE_NAMES[kind].one.toLowerCase()} they're for, riskiest first within each. One that's for several shows in each.`,
      groups: (rows) =>
        byStructure(state, [...rows].sort(byRisk), (r) => capabilitiesOfRow(state, r), kind).map((g) =>
          withFigure({ key: g.id ?? "none", head: <StructureHead kind={kind} group={g} />, rows: g.items }),
        ),
    })),
  ];
}

/* How some rows' risk spreads, for a list page's first card: how many of each verdict, worst first, then those not rated, each opening its filter. */
export function riskParts(rows: RiskRow[]): SpreadPart[] {
  const count = (v: Verdict | Unrated) => rows.filter((r) => r.verdict === v).length;
  return [
    ...VERDICTS.map((v) => ({
      key: v,
      name: VERDICT_NAMES[v].name.toLowerCase(),
      n: count(v),
      color: VERDICT_COLOR[v],
      href: listHref(undefined, { verdict: v }),
      mark: <RiskBars verdict={v} size="small" />,
    })),
    { key: UNRATED, name: "not rated", n: count(UNRATED), color: "divider", href: listHref(undefined, { verdict: UNRATED }) },
  ];
}

/* Faint, for what isn't there, such as a part of an unrated decision. */
const faintSx: SystemStyleObject<Theme> = { color: "text.disabled" };

/* A dash for a part that isn't there. */
const Dash = ({ title }: { title: string }) => (
  <Tooltip title={title}>
    <Box component="span" sx={faintSx}>
      –
    </Box>
  </Tooltip>
);

/* A row's risk mark, opening how it's worked out, or a dash where it isn't rated: the first column of a table, a list item's lead. */
export const RiskLead = ({ row }: { row: RiskRow }) => (row.risk ? <GapRiskMark risk={row.risk} on={row.on} /> : <Dash title="Not rated" />);

/* Its kind, and whether it breaks a claim, in a quiet line. */
export function KindLine({ row }: { row: RiskRow }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", gap: 1, fontSize: 11.5, color: "text.disabled" }}>
      <span>{row.kind === "technical" ? "Technical" : "Product"}</span>
      {row.claim ? <ClaimTag /> : null}
    </Box>
  );
}

/* That it breaks a claim, in the warning color. */
export const ClaimTag = () => (
  <Box component="span" sx={{ fontSize: 11.5, fontWeight: 600, color: "warning.main" }}>
    Breaks a claim
  </Box>
);

/*
 * A table's columns: its risk, opening how it's worked out, its impact,
 * likelihood and reach, the stability of the capability it scores highest
 * on, what it is with its kind under it, and what it's on, less its group's.
 * A phone keeps its risk and what it is.
 */
export function riskColumns(state: DocqetState, of: RiskListOf): ListColumn<RiskRow>[] {
  return [
    { id: "risk", head: "Risk", term: "risk", width: 58, cell: (r) => <RiskLead row={r} /> },
    {
      id: "impact",
      head: (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <RiskPartIcon part="impact" size={13} />
          Impact
        </Box>
      ),
      wide: true,
      cell: (r) => (r.impact === UNRATED ? <Dash title="Not rated" /> : <ImpactBadge impact={r.impact} eyebrow={of.eyebrow} inButton />),
    },
    {
      id: "likelihood",
      head: (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <RiskPartIcon part="likelihood" size={13} />
          Likelihood
        </Box>
      ),
      wide: true,
      cell: (r) => (r.likelihood === UNRATED ? <Dash title="Not rated" /> : <JudgementBadge part="likelihood" value={r.likelihood} inButton />),
    },
    {
      id: "reach",
      head: (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
          <RiskPartIcon part="reach" size={13} />
          Reach
        </Box>
      ),
      wide: true,
      cell: (r) => (r.reach === UNRATED ? <Dash title="Not rated" /> : <JudgementBadge part="reach" value={r.reach} inButton />),
    },
    {
      id: "stability",
      head: "Stability",
      term: "stability",
      wide: true,
      cell: (r) =>
        r.level ? <CapabilityStability level={r.level} name={r.on?.capability.name ?? STABILITY[r.level].name} focusable={false} /> : <Dash title="No level" />,
    },
    {
      id: "name",
      head: of.one[0].toUpperCase() + of.one.slice(1),
      cell: (r) => (
        <Box component="span" sx={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <Tooltip title={r.tip}>
            <Box component="a" href={r.href} sx={{ minWidth: 0 }}>
              <Excerpt text={r.name} lines={1} />
            </Box>
          </Tooltip>
          <KindLine row={r} />
        </Box>
      ),
    },
    {
      id: "on",
      head: "On",
      wide: true,
      width: 220,
      cell: (r, at) => (
        <Box component="span" sx={{ display: "block", maxWidth: 220, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis", fontSize: 12.5 }}>
          <OnLinks state={state} on={r.subjects.filter((ref) => ref !== at.here)} quiet />
          {r.aside}
        </Box>
      ),
    },
  ];
}
