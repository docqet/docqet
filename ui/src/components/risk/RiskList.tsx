import { useState, type ChangeEvent, type ReactNode } from "react";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import Box from "@mui/material/Box";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListSubheader from "@mui/material/ListSubheader";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { CapabilityStability } from "../CapabilityLabel";
import { Excerpt } from "../markdown/Markdown";
import { IMPACT_NAMES, ImpactBadge, JudgementBadge, LIKELIHOOD_NAMES, PartTag, REACH_NAMES, RiskPartIcon } from "./ImpactBadge";
import { GapRiskMark, RiskBars, VERDICT_NAMES } from "./RiskScore";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import { OnLinks, SubjectLink } from "../SubjectLink";
import { STRUCTURE_KINDS, STRUCTURE_NAMES, StructureHead, byStructure, capabilitiesOfSubject, type StructureKind } from "../structure";
import { visuallyHiddenSx } from "../indexParts";
import { menuSlots } from "../shell/ProductPicker";
import { Count, Empty, Section } from "../shell/layout";
import { navigate, withParam } from "../../routes";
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
 * A list of things that carry risk, gaps or open decisions, as one table:
 * each one's risk, impact, likelihood, reach, the stability of the
 * capability it scores highest on, what it is, and what it's on. They can be
 * searched, filtered by each part of the risk model, its verdict, impact,
 * likelihood, reach, stability and whether it breaks a claim, and by kind,
 * and ordered by any of them, riskiest first within each. All of it is in
 * the address, so a view can be linked to. An open decision that isn't rated
 * has no risk, so it's "not rated" in each part, and comes last.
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
  /* What a search matches, lowercased by the search. */
  text: string;
  /* Anything to show beside what it's on, such as a gap's initiatives. */
  aside?: ReactNode;
};

/* What a list is of, in words, and what its impact means. */
export type RiskListOf = { one: string; many: string; eyebrow: string };

/* ——— Filters and order ——— */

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

/* Values only some lists have, offered only where a row has them. */
const OPTIONAL = new Set(["none", UNRATED]);

/* The filters an address sets: a value for each part it names. */
type Filters = Partial<Record<PartId, string>>;

function filtersFrom(search: URLSearchParams): Filters {
  const filters: Filters = {};
  for (const id of PART_IDS) {
    const v = search.get(id);
    if (v && (PARTS[id].values as readonly string[]).includes(v)) filters[id] = v;
  }
  return filters;
}

/* Whether a row passes every filter, leaving out `except`, so a filter's own counts show what choosing each value would give. */
const passes = (row: RiskRow, filters: Filters, except?: PartId) => PART_IDS.every((id) => id === except || !filters[id] || PARTS[id].of(row) === filters[id]);

/* Whether a row matches what's typed. */
const matchesQuery = (row: RiskRow, query: string) => {
  const q = query.trim().toLowerCase();
  return !q || row.text.toLowerCase().includes(q);
};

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

/*
 * How rows can be ordered: riskiest first, or grouped by a part of the risk
 * model, by what they're on, or by the area, feature, initiative or persona
 * they're for, riskiest first within each.
 */
const RISK_ORDERS = ["risk", "verdict", "impact", "likelihood", "reach", "stability", "subject"] as const;
const ORDERS = [...RISK_ORDERS, ...STRUCTURE_KINDS] as const;
type Order = (typeof ORDERS)[number];
const ORDER_NAMES: Record<Order, string> = {
  risk: "Riskiest first",
  verdict: "Risk",
  impact: "Impact",
  likelihood: "Likelihood",
  reach: "Reach",
  stability: "Stability",
  subject: "What it's on",
  area: STRUCTURE_NAMES.area.one,
  feature: STRUCTURE_NAMES.feature.one,
  initiative: STRUCTURE_NAMES.initiative.one,
  persona: STRUCTURE_NAMES.persona.one,
};
const isStructure = (order: Order): order is StructureKind => (STRUCTURE_KINDS as readonly string[]).includes(order);

/* The capabilities a row is on: where its risk shows, or, for an open decision that isn't rated, those the docs it's on cover. */
const capabilitiesOfRow = (state: DocqetState, r: RiskRow) =>
  r.risk?.on.length
    ? r.risk.on.map((o) => o.capability)
    : [...new Set(r.subjects.flatMap((ref) => capabilitiesOfSubject(state, refParts(ref).type, refParts(ref).id)))];

/* Each verdict's color: unacceptable the alarm color, tolerable the soft yellow, and acceptable neutral, since it may rightly stay open for good. */
const VERDICT_COLOR: Record<Verdict, string> = { unacceptable: "error.main", tolerable: "impact.inconvenient", acceptable: "text.disabled" };

/* Rows riskiest first: by score, then by how much weight where they score highest. Unrated ones, at -1, come last. */
export const byRisk = (a: RiskRow, b: RiskRow) => b.score - a.score || (b.on?.weight ?? 0) - (a.on?.weight ?? 0);

/* ——— The list ——— */

/*
 * The rows, searched and filtered as the address says, in its order.
 * `groupFigure` is what a group shows at its right, such as its gaps'
 * risk, where the list has one.
 */
export function RiskList({
  state,
  rows,
  of,
  groupFigure,
}: {
  state: DocqetState;
  rows: RiskRow[];
  of: RiskListOf;
  groupFigure?: (rows: RiskRow[]) => ReactNode;
}) {
  const search = new URLSearchParams(window.location.search);
  const query = search.get("q") ?? "";
  const filters = filtersFrom(search);
  const order: Order = (ORDERS as readonly string[]).includes(search.get("order") ?? "") ? (search.get("order") as Order) : "risk";
  /* The filters' counts follow what's typed, so each says what choosing it would leave. */
  const typed = rows.filter((r) => matchesQuery(r, query));
  const shown = typed.filter((r) => passes(r, filters));
  const narrowed = PART_IDS.some((id) => filters[id]) || query.trim() !== "";
  const count = (n: number) => `${n} ${n === 1 ? of.one : of.many}`;
  if (!rows.length) return <Empty>No {of.many} written down.</Empty>;
  return (
    <>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 24px", mb: 1.5 }}>
        {/* What's typed is in the address, like the filters, replacing its entry so back doesn't step through each letter. */}
        <SearchBox value={query} onChange={(q) => navigate(withParam("q", q || null), true)} label={`Search ${of.many}`} />
        <OrderMenu order={order} />
      </Box>
      <Box role="group" aria-label="Filters" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, mb: 2.5 }}>
        <Box component="span" sx={{ mr: 0.5, typography: "overline", color: "text.disabled" }}>
          Filter
        </Box>
        {PART_IDS.map((id) => (
          <FilterMenu key={id} part={id} rows={typed} filters={filters} />
        ))}
        {narrowed ? (
          <Box component="a" href={clearHref()} sx={{ ml: 0.5, fontSize: 12.5, color: "primary.main" }}>
            Clear all
          </Box>
        ) : null}
        {/* How many the search and filters leave, said aloud as they change. */}
        <Box component="span" aria-live="polite" sx={visuallyHiddenSx}>
          {narrowed ? `${shown.length} of ${count(rows.length)} match` : count(rows.length)}
        </Box>
      </Box>
      <Section
        title={of.many[0].toUpperCase() + of.many.slice(1)}
        count={shown.length}
        note={
          shown.length
            ? order === "risk"
              ? "Riskiest first. Open a score to see how it's worked out."
              : isStructure(order)
                ? `By the ${STRUCTURE_NAMES[order].one.toLowerCase()} they're for, riskiest first within each. One that's for several shows in each.`
                : `By ${ORDER_NAMES[order].toLowerCase()}, worst first, and riskiest first within each. Open a score to see how it's worked out.`
            : undefined
        }
      >
        {!shown.length ? (
          <Empty>No {of.many} match.</Empty>
        ) : order === "risk" ? (
          <RiskTable state={state} rows={shown} of={of} first={50} />
        ) : isStructure(order) ? (
          byStructure(state, shown, (r) => capabilitiesOfRow(state, r), order).map((g) => (
            <RowGroup key={g.id ?? "none"} head={<StructureHead kind={order} group={g} />} state={state} rows={g.items} of={of} figure={groupFigure} />
          ))
        ) : order === "subject" ? (
          bySubjectOf(shown).map((g) => (
            <RowGroup
              key={g.ref}
              head={<SubjectLink state={state} type={refParts(g.ref).type} id={refParts(g.ref).id} withLevel />}
              state={state}
              rows={g.rows}
              of={of}
              figure={groupFigure}
              here={g.ref}
            />
          ))
        ) : (
          PARTS[order].values.map((v) => {
            const these = shown.filter((r) => PARTS[order].of(r) === v);
            return these.length ? (
              <RowGroup key={v} head={<GroupHead part={order} value={v} />} state={state} rows={these} of={of} figure={groupFigure} />
            ) : null;
          })
        )}
      </Section>
    </>
  );
}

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

/* The address with the search and every filter cleared, keeping the order, the tab and the scope. */
function clearHref() {
  const params = new URLSearchParams(window.location.search);
  for (const id of PART_IDS) params.delete(id);
  params.delete("q");
  return `?${params}`;
}

/* A box to search the rows by typing. */
export function SearchBox({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <Box
      component="label"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.75,
        flex: "1 1 280px",
        maxWidth: 420,
        py: 0.75,
        px: 1.25,
        border: 1,
        borderColor: "surface.borderStrong",
        borderRadius: "8px",
        bgcolor: "background.paper",
        /* The box's border is the input's focus ring. */
        "&:focus-within": { borderColor: "primary.main" },
      }}
    >
      <SearchRoundedIcon sx={{ fontSize: 17, color: "text.secondary" }} />
      <Box
        component="input"
        type="search"
        value={value}
        placeholder={label}
        aria-label={label}
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, bgcolor: "transparent", color: "text.primary", font: "inherit", fontSize: 13.5 }}
      />
    </Box>
  );
}

/* A part's filter, as a button saying its value, opening each value with how many rows it would leave given the search and other filters. */
function FilterMenu({ part, rows, filters }: { part: PartId; rows: RiskRow[]; filters: Filters }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const others = rows.filter((r) => passes(r, filters, part));
  const values = (PARTS[part].values as readonly string[]).filter(
    (v) => !OPTIONAL.has(v) || v === filters[part] || others.some((r) => PARTS[part].of(r) === v),
  );
  const value = filters[part];
  return (
    <>
      <Box
        component="button"
        type="button"
        data-on={value ? true : undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={anchor ? true : undefined}
        sx={filterSx}
      >
        {!value && (part === "impact" || part === "likelihood" || part === "reach") ? <RiskPartIcon part={part} size={14} /> : null}
        {PARTS[part].label}
        {value ? <FilterValue part={part} value={value} /> : null}
        <ExpandMoreRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
      </Box>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} slotProps={menuSlots(anchor)}>
        <MenuItem component="a" href={withParam(part, null)} selected={!value} sx={filterItemSx}>
          <span>Any</span>
          <Box component="span" sx={countSx}>
            {others.length}
          </Box>
        </MenuItem>
        {values.map((v) => (
          <MenuItem key={v} component="a" href={withParam(part, v)} selected={value === v} sx={filterItemSx}>
            <FilterValue part={part} value={v} />
            <Box component="span" sx={countSx}>
              {others.filter((r) => PARTS[part].of(r) === v).length}
            </Box>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

/* A filter or the order: what it is, then its value where one is chosen, lit in the accent while a value is. */
export const filterSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.75,
  py: "3px",
  pr: 0.75,
  pl: 1.25,
  font: "inherit",
  fontSize: 12.5,
  fontWeight: 600,
  color: "text.secondary",
  bgcolor: "transparent",
  border: 1,
  borderColor: "surface.borderStrong",
  borderRadius: "6px",
  cursor: "pointer",
  "&:hover": { color: "text.primary", borderColor: "text.disabled" },
  "& strong": { fontWeight: 650, color: "text.primary" },
  "&[data-on]": {
    color: "primary.main",
    bgcolor: "surface.accentSoft",
    borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 45%, transparent)`,
    "& strong": { color: "primary.main" },
  },
};

/* A value in a filter's menu, with how many rows it would leave at the right. */
export const filterItemSx: SystemStyleObject<Theme> = { justifyContent: "space-between", gap: 2, minWidth: 200 };

export const countSx: SystemStyleObject<Theme> = { fontSize: 11, fontVariantNumeric: "tabular-nums", color: "text.disabled" };

/* Faint, for what isn't there, such as a part of an unrated decision. */
const faintSx: SystemStyleObject<Theme> = { color: "text.disabled" };

/* A value in a filter's menu or a group's heading, in its color where it has one. */
function FilterValue({ part, value }: { part: PartId; value: string }) {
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
          fontVariantNumeric: "tabular-nums",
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

/* The order, as a button saying it, opening each order there is. */
function OrderMenu({ order }: { order: Order }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <Box
        component="button"
        type="button"
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={anchor ? true : undefined}
        sx={filterSx}
      >
        Order by
        <strong>{ORDER_NAMES[order]}</strong>
        <ExpandMoreRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
      </Box>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} slotProps={menuSlots(anchor)}>
        {RISK_ORDERS.map((o) => (
          <MenuItem key={o} component="a" href={withParam("order", o === "risk" ? null : o)} selected={o === order}>
            {ORDER_NAMES[o]}
          </MenuItem>
        ))}
        <ListSubheader sx={{ lineHeight: "32px", typography: "overline", color: "text.disabled", bgcolor: "transparent" }}>What it&rsquo;s for</ListSubheader>
        {STRUCTURE_KINDS.map((o) => (
          <MenuItem key={o} component="a" href={withParam("order", o)} selected={o === order}>
            {ORDER_NAMES[o]}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

/*
 * How some rows' risk spreads, under their count in a page's header: the
 * bar, then how many there are of each risk, and of none where some aren't
 * rated, each in its color, each showing only those.
 */
export function RiskSpread({ rows }: { rows: RiskRow[] }) {
  const count = (v: Verdict | Unrated) => rows.filter((r) => r.verdict === v).length;
  const parts = VERDICTS.filter((v) => count(v));
  const unrated = count(UNRATED);
  const linkSx: SystemStyleObject<Theme> = {
    display: "inline-flex",
    alignItems: "center",
    gap: 0.75,
    fontSize: 12.5,
    color: "text.secondary",
    textDecoration: "none",
    "&:hover": { color: "text.primary" },
  };
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 0.5 }}>
      {parts.length ? (
        <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
          <Box component="span" sx={{ typography: "overline", color: "text.disabled" }}>
            Risk spread
          </Box>
          <Box component="span" aria-hidden sx={{ display: "flex", flex: 1, gap: "2px", height: 8, borderRadius: "2px" }}>
            {parts.map((v) => (
              <Box key={v} component="span" sx={{ flexGrow: count(v), minWidth: 4, borderRadius: "2px", bgcolor: VERDICT_COLOR[v] }} />
            ))}
          </Box>
        </Box>
      ) : null}
      <Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
        {parts.map((v) => (
          <Box component="a" key={v} href={withParam("verdict", v)} sx={[linkSx, { "& strong": { fontWeight: 700, color: VERDICT_COLOR[v] } }]}>
            <RiskBars verdict={v} size="small" />
            <strong>{count(v)}</strong> {VERDICT_NAMES[v].name.toLowerCase()}
          </Box>
        ))}
        {unrated ? (
          <Box component="a" href={withParam("verdict", UNRATED)} sx={[linkSx, { "& strong": { fontWeight: 700 } }]}>
            <strong>{unrated}</strong> not rated
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}

/* A group's heading: its value, in its color where it has one. */
function GroupHead({ part, value }: { part: PartId; value: string }) {
  return (
    <Box component="span" sx={{ fontWeight: 650 }}>
      <FilterValue part={part} value={value} />
    </Box>
  );
}

/* A group of rows under a heading, with how many and its figure, its first few, then the rest on asking. */
function RowGroup({
  head,
  state,
  rows,
  of,
  figure,
  here,
}: {
  head: ReactNode;
  state: DocqetState;
  rows: RiskRow[];
  of: RiskListOf;
  figure?: (rows: RiskRow[]) => ReactNode;
  here?: string;
}) {
  return (
    <Box sx={groupSx}>
      <Box component="header" sx={groupHeadSx}>
        {head}
        <Count n={rows.length} />
        {figure && rows.length > 1 ? (
          <Box component="span" sx={{ ml: "auto" }}>
            {figure(rows)}
          </Box>
        ) : null}
      </Box>
      <RiskTable state={state} rows={rows} of={of} first={8} here={here} bare />
    </Box>
  );
}

/* A card: on the paper, ruled, with rounder corners than MUI's Card. */
const cardSx: SystemStyleObject<Theme> = { bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px" };

/* A group of rows in a card of its own. */
export const groupSx: SystemStyleObject<Theme> = { ...cardSx, mb: 1.5, overflow: "hidden" };

/* A group's heading: what they're grouped by, how many, and anything else at the right, on a faint band. */
export const groupHeadSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "4px 10px",
  px: 1.75,
  py: 1.25,
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 2.5%, transparent)`,
  borderBottom: 1,
  borderColor: "divider",
};

/*
 * The rows as a table: each one's risk, opening how it's worked out, its
 * impact, likelihood and reach, the stability of the capability it scores
 * highest on, what it is, its kind, whether it breaks a claim, and what it's
 * on. The first `first`, then the rest on asking.
 */
function RiskTable({
  state,
  rows,
  of,
  first,
  here,
  bare = false,
}: {
  state: DocqetState;
  rows: RiskRow[];
  of: RiskListOf;
  first: number;
  here?: string;
  bare?: boolean;
}) {
  return (
    <Box
      role="table"
      aria-label={of.many}
      sx={[
        { position: "relative", overflow: "hidden", bgcolor: "background.paper", "& > [role=row] + [role=row]": { borderTop: 1, borderColor: "divider" } },
        !bare && cardSx,
      ]}
    >
      <Box role="row" sx={[trSx, thSx]}>
        <span role="columnheader">Risk</span>
        <span role="columnheader">
          <RiskPartIcon part="impact" size={13} />
          Impact
        </span>
        <span role="columnheader">
          <RiskPartIcon part="likelihood" size={13} />
          Likelihood
        </span>
        <span role="columnheader">
          <RiskPartIcon part="reach" size={13} />
          Reach
        </span>
        <span role="columnheader">Stability</span>
        <span role="columnheader">{of.one[0].toUpperCase() + of.one.slice(1)}</span>
        <span role="columnheader">On</span>
      </Box>
      <ShowFirst n={first} total={rows.length} many={of.many} inline={bare}>
        {(n) => rows.slice(0, n).map((r) => <RiskLine key={r.key} state={state} row={r} of={of} here={here} />)}
      </ShowFirst>
    </Box>
  );
}

/*
 * A row of the table: on a desktop, a column for each part; from a tablet
 * down, the marks on one line over what it is and what it's on; on a phone,
 * the marks wrap.
 */
const trSx: SystemStyleObject<Theme> = {
  display: { xs: "flex", sm: "grid" },
  flexWrap: "wrap",
  gridTemplateColumns: { sm: "58px repeat(4, auto) minmax(0, 1fr)", md: "58px 124px 100px 64px 76px minmax(0, 1fr) minmax(0, 220px)" },
  alignItems: "center",
  columnGap: { xs: 1, sm: 1.5 },
  rowGap: { xs: 0.5, md: 1.5 },
  py: "7px",
  px: 1.75,
  fontSize: 13.5,
  /* Every cell is a span, so these are the impact, likelihood and reach. */
  "& > :nth-of-type(2), & > :nth-of-type(3), & > :nth-of-type(4)": { justifySelf: "start" },
};

/* The headings: small, uppercase and faint; from a tablet down, where the columns go, for screen readers only. */
const thSx = (t: Theme): SystemStyleObject<Theme> => ({
  py: 1,
  fontSize: 11,
  fontWeight: 650,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: "text.disabled",
  "& > span": { display: "inline-flex", alignItems: "center", gap: "5px" },
  [t.breakpoints.down("md")]: visuallyHiddenSx,
});

/* A dash for a part that isn't there. */
const Dash = ({ title }: { title: string }) => (
  <Tooltip title={title}>
    <Box component="span" sx={faintSx}>
      –
    </Box>
  </Tooltip>
);

function RiskLine({ state, row: r, of, here }: { state: DocqetState; row: RiskRow; of: RiskListOf; here?: string }) {
  return (
    <Box role="row" sx={[trSx, { "&:hover": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 2.5%, transparent)` } }]}>
      <span role="cell">{r.risk ? <GapRiskMark risk={r.risk} on={r.on} /> : <Dash title="Not rated" />}</span>
      <span role="cell">{r.impact === UNRATED ? <Dash title="Not rated" /> : <ImpactBadge impact={r.impact} eyebrow={of.eyebrow} inButton />}</span>
      <span role="cell">{r.likelihood === UNRATED ? <Dash title="Not rated" /> : <JudgementBadge part="likelihood" value={r.likelihood} inButton />}</span>
      <span role="cell">{r.reach === UNRATED ? <Dash title="Not rated" /> : <JudgementBadge part="reach" value={r.reach} inButton />}</span>
      <span role="cell">
        {r.level ? (
          <CapabilityStability level={r.level} name={r.on?.capability.name ?? STABILITY[r.level].name} focusable={false} />
        ) : (
          <Dash title="No level" />
        )}
      </span>
      <Box
        component="span"
        role="cell"
        sx={{ display: "flex", flexDirection: "column", minWidth: 0, flexBasis: "100%", gridColumn: { sm: "1 / -1", md: "auto" } }}
      >
        <Tooltip title={r.tip}>
          <Box component="a" href={r.href} sx={{ minWidth: 0, color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }}>
            <Excerpt text={r.name} lines={1} />
          </Box>
        </Tooltip>
        {r.detail ? (
          <Box component="span" sx={{ minWidth: 0, fontSize: 12.5, color: "text.secondary" }}>
            <Excerpt text={r.detail} lines={1} />
          </Box>
        ) : null}
        <Box component="span" sx={{ display: "inline-flex", gap: 1, fontSize: 11.5, color: "text.disabled" }}>
          <span>{r.kind === "technical" ? "Technical" : "Product"}</span>
          {r.claim ? (
            <Box component="span" sx={{ fontWeight: 600, color: "warning.main" }}>
              Breaks a claim
            </Box>
          ) : null}
        </Box>
      </Box>
      {/* What it's on, and anything beside it, quieter here and lined up at the right. */}
      <Box
        component="span"
        role="cell"
        sx={{
          minWidth: 0,
          flexBasis: "100%",
          gridColumn: { sm: "1 / -1", md: "auto" },
          overflow: "hidden",
          fontSize: 12.5,
          whiteSpace: "nowrap",
          textOverflow: "ellipsis",
          textAlign: { xs: "left", md: "right" },
        }}
      >
        <OnLinks state={state} on={r.subjects.filter((ref) => ref !== here)} quiet />
        {r.aside}
      </Box>
    </Box>
  );
}

/* A long list cut short: its first `n`, then a button for the rest. `inline` is the quieter line under a group. */
export function ShowFirst({
  n,
  total,
  many,
  inline = false,
  children,
}: {
  n: number;
  total: number;
  many: string;
  inline?: boolean;
  children: (shown: number) => ReactNode;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? total : Math.min(n, total);
  return (
    <>
      {children(shown)}
      {shown < total ? (
        <Box component="button" type="button" onClick={() => setAll(true)} sx={[moreSx, inline && moreInlineSx]}>
          {inline ? `${total - shown} more ${many}` : `Show all ${total} ${many}`}
        </Box>
      ) : null}
    </>
  );
}

/* The rest of a long list, on asking: a quiet line the width of the table. */
const moreSx: SystemStyleObject<Theme> = {
  display: "block",
  width: "100%",
  m: 0,
  p: 1,
  font: "inherit",
  fontSize: 13,
  fontWeight: 600,
  color: "primary.main",
  bgcolor: "transparent",
  border: 0,
  borderTop: 1,
  borderColor: "divider",
  cursor: "pointer",
  "&:hover": { bgcolor: "surface.accentSoft" },
};

/* Under a group's few: lined up with the rows' text on a wider screen. */
const moreInlineSx: SystemStyleObject<Theme> = {
  pt: "7px",
  pr: 1.75,
  pb: "9px",
  pl: { xs: 1.75, sm: "138px" },
  textAlign: "left",
  fontSize: 12.5,
};
