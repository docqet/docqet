// docqet:implements capability:open-gaps component:gaps-page
import { useState, type ChangeEvent, type ReactNode } from "react";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import Box from "@mui/material/Box";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { plural } from "../../components/names";
import { CapabilityStability } from "../../components/CapabilityLabel";
import { LeftLabel, gapKind } from "../../components/left/LeftMark";
import { Excerpt, plainText } from "../../components/markdown/Markdown";
import { IMPACT_NAMES, ImpactBadge, JudgementBadge, LIKELIHOOD_NAMES, PartTag, REACH_NAMES, RiskPartIcon } from "../../components/risk/ImpactBadge";
import { GapRiskMark, RiskBars, RiskScore, VERDICT_NAMES } from "../../components/risk/RiskScore";
import { GapInitiatives } from "../../components/risk/GapRows";
import { STABILITY, STABILITY_LEVEL_IDS } from "../../components/stability/stability";
import { SubjectLink } from "../../components/SubjectLink";
import { visuallyHiddenSx } from "../../components/indexParts";
import { menuSlots } from "../../components/shell/ProductPicker";
import { Count, Empty, PageHeader, Section, Stat, View } from "../../components/shell/layout";
import { summed } from "../../model";
import { docHref, navigate, sectionHref, withParam, type Route } from "../../routes";
import {
  IMPACTS,
  LIKELIHOODS,
  REACHES,
  VERDICTS,
  bySubject,
  find,
  subjectOf,
  technicalDoc,
  type Doc,
  type DocqetState,
  type Gap,
  type Impact,
  type Level,
  type Likelihood,
  type Reach,
  type RiskAcross,
  type RiskOn,
  type Verdict,
} from "../../state";
import { cardSx, groupHeadSx, groupSx } from "../steps/List";

/*
 * Every gap still open, through the lenses, as one table: each one's risk,
 * impact, likelihood, reach, the stability of the capability it scores
 * highest on, its kind, whether it breaks a claim, and what it's on. They
 * can be searched by name, description or what they're on, filtered by each
 * part of the risk model, its verdict, impact, likelihood, reach, stability
 * and whether it breaks a claim, and by kind, and ordered by any of them,
 * riskiest first within each. All of it is in the address, so a view can be
 * linked to.
 */
export default function GapsPage({ state }: { state: DocqetState; route: Route }) {
  const search = new URLSearchParams(window.location.search);
  const rows = rowsOf(state);
  /* What's typed is in the address, like the filters, replacing its entry so back doesn't step through each letter. */
  const query = search.get("q") ?? "";
  const onQuery = (q: string) => navigate(withParam("q", q || null), true);
  return (
    <View title="Gaps" wide>
      <PageHeader
        title="Gaps"
        lede={
          <>
            Everything written down as missing, riskiest first: what&rsquo;s at stake in leaving each open, and what it&rsquo;s on. Which to close first is
            under <a href={sectionHref("steps")}>Steps</a>; what we chose on purpose is under <a href={sectionHref("decided")}>Decided</a>.
          </>
        }
        stats={
          <Stat
            wide
            label={
              <LeftLabel kind="product-gap" term="gap" size={13} hoverOnly>
                Gaps
              </LeftLabel>
            }
            value={rows.length || "None"}
            note={rows.length ? <GapSpread rows={rows} /> : "Nothing written down to close"}
          />
        }
      />
      <GapsTable state={state} rows={rows} search={search} query={query} onQuery={onQuery} />
    </View>
  );
}

/* ——— Rows ——— */

/* A gap as the page shows it: every part of its risk where it scores highest. */
type GapRow = {
  gap: Gap;
  /* Where it scores highest, or null where it's on no capability with a level. */
  on: RiskOn | null;
  score: number;
  verdict: Verdict;
  kind: "product" | "technical";
  impact: Impact;
  likelihood: Likelihood;
  reach: Reach;
  level: Level | null;
  claim: boolean;
  /* What it's on, by name, for searching. */
  subject: string;
};

/* Every gap showing as a row, riskiest first. */
function rowsOf(state: DocqetState): GapRow[] {
  return state.gaps
    .map((gap) => {
      const on = gap.risk.on[0] ?? null;
      return {
        gap,
        on,
        score: gap.risk.score,
        verdict: gap.risk.verdict,
        kind: gapKind(gap) === "technical-gap" ? ("technical" as const) : ("product" as const),
        impact: gap.impact,
        likelihood: gap.risk.likelihood,
        reach: gap.risk.reach,
        level: on?.capability.stability ?? null,
        claim: on?.claim ?? false,
        subject: subjectName(state, gap),
      };
    })
    .sort((a, b) => b.score - a.score || (b.on?.weight ?? 0) - (a.on?.weight ?? 0));
}

/* The name of what a gap is on, or its ID where it isn't showing. */
function subjectName(state: DocqetState, gap: Gap): string {
  const { type, id } = subjectOf(gap);
  const doc: Doc | undefined =
    type === "mechanism" || type === "component"
      ? technicalDoc(state, `${type}:${id}`)
      : find<Doc>(type === "area" ? state.areas : type === "feature" ? state.features : state.capabilities, id);
  return doc?.name ?? id;
}

/* Whether a row matches what's typed: its name, ID, description or what it's on. */
const matchesQuery = (row: GapRow, query: string) => {
  const q = query.trim().toLowerCase();
  return !q || `${row.gap.name} ${row.gap.id} ${plainText(row.gap.description)} ${row.subject}`.toLowerCase().includes(q);
};

/* What's at stake across some rows, as a group's figure: their scores, riskiest first, the highest, and how many fall in each verdict. */
const acrossRows = (rows: GapRow[]): RiskAcross<Gap> =>
  summed([...rows].sort((a, b) => b.score - a.score).map((r) => ({ item: r.gap, risk: r.gap.risk, on: r.on, score: r.score, verdict: r.verdict })));

/* ——— Filters and order ——— */

/* Each part of the risk model a row can be filtered or grouped by, with its values worst first, and the value a row has. */
const PARTS = {
  verdict: { label: "Risk", values: [...VERDICTS] as string[], of: (r: GapRow) => r.verdict },
  impact: { label: "Impact", values: [...IMPACTS] as string[], of: (r: GapRow) => r.impact },
  likelihood: { label: "Likelihood", values: [...LIKELIHOODS] as string[], of: (r: GapRow) => r.likelihood },
  reach: { label: "Reach", values: [...REACHES] as string[], of: (r: GapRow) => r.reach },
  stability: { label: "Stability", values: [...[...STABILITY_LEVEL_IDS].reverse(), "none"] as string[], of: (r: GapRow) => r.level ?? "none" },
  claim: { label: "Claim", values: ["breaks", "keeps"], of: (r: GapRow) => (r.claim ? "breaks" : "keeps") },
  kind: { label: "Kind", values: ["product", "technical"], of: (r: GapRow) => r.kind },
} as const;

type PartId = keyof typeof PARTS;
const PART_IDS = Object.keys(PARTS) as PartId[];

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
const passes = (row: GapRow, filters: Filters, except?: PartId) => PART_IDS.every((id) => id === except || !filters[id] || PARTS[id].of(row) === filters[id]);

/* What each value of a part is called. */
function valueName(part: PartId, value: string): string {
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

/* How the gaps can be ordered: riskiest first, or grouped by a part of the risk model or by what they're on, riskiest first within each. */
const ORDERS = ["risk", "verdict", "impact", "likelihood", "reach", "stability", "subject"] as const;
type Order = (typeof ORDERS)[number];
const ORDER_NAMES: Record<Order, string> = {
  risk: "Riskiest first",
  verdict: "Risk",
  impact: "Impact",
  likelihood: "Likelihood",
  reach: "Reach",
  stability: "Stability",
  subject: "What it's on",
};

/* Each verdict's color: unacceptable the alarm color, tolerable the soft yellow, and acceptable neutral, since it may rightly stay open for good. */
const VERDICT_COLOR: Record<Verdict, string> = { unacceptable: "error.main", tolerable: "impact.inconvenient", acceptable: "text.disabled" };

/* ——— The table ——— */

/* The gaps, searched and filtered as the address says, in its order. */
function GapsTable({
  state,
  rows,
  search,
  query,
  onQuery,
}: {
  state: DocqetState;
  rows: GapRow[];
  search: URLSearchParams;
  query: string;
  onQuery: (q: string) => void;
}) {
  const filters = filtersFrom(search);
  const order: Order = (ORDERS as readonly string[]).includes(search.get("order") ?? "") ? (search.get("order") as Order) : "risk";
  /* The filters' counts follow what's typed, so each says what choosing it would leave. */
  const typed = rows.filter((r) => matchesQuery(r, query));
  const shown = typed.filter((r) => passes(r, filters));
  const active = PART_IDS.filter((id) => filters[id]);
  const narrowed = active.length > 0 || query.trim() !== "";
  if (!rows.length) return <Empty>No gaps written down.</Empty>;
  return (
    <>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 24px", mb: 1.5 }}>
        <SearchBox value={query} onChange={onQuery} />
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
          {narrowed ? `${shown.length} of ${plural(rows.length, "gap", "gaps")} match` : plural(rows.length, "gap", "gaps")}
        </Box>
      </Box>
      <Section
        title="Gaps"
        count={shown.length}
        note={
          shown.length
            ? order === "risk"
              ? "Riskiest first. Open a score to see how it's worked out."
              : `By ${ORDER_NAMES[order].toLowerCase()}, worst first, and riskiest first within each. Open a score to see how it's worked out.`
            : undefined
        }
      >
        {!shown.length ? (
          <Empty>No gaps match.</Empty>
        ) : order === "risk" ? (
          <GapTable state={state} rows={shown} first={50} />
        ) : order === "subject" ? (
          bySubject(shown.map((r) => ({ ...r, id: r.gap.id }))).map((g) => (
            <GapGroup
              key={`${g.type}:${g.id}`}
              head={<SubjectLink state={state} type={g.type} id={g.id} withLevel />}
              state={state}
              rows={g.items}
              here={g.id}
            />
          ))
        ) : (
          PARTS[order].values.map((v) => {
            const these = shown.filter((r) => PARTS[order].of(r) === v);
            return these.length ? <GapGroup key={v} head={<GroupHead part={order} value={v} />} state={state} rows={these} /> : null;
          })
        )}
      </Section>
    </>
  );
}

/* The address with the search and every filter cleared, keeping the order and the lenses. */
function clearHref() {
  const params = new URLSearchParams(window.location.search);
  for (const id of PART_IDS) params.delete(id);
  params.delete("q");
  return `?${params}`;
}

/* A box to search the gaps by typing. */
function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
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
        placeholder="Search gaps by name, description or what they're on"
        aria-label="Search gaps by name, description or what they're on"
        onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
        sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, bgcolor: "transparent", color: "text.primary", font: "inherit", fontSize: 13.5 }}
      />
    </Box>
  );
}

/* A part's filter, as a button saying its value, opening each value with how many gaps it would leave given the search and other filters. */
function FilterMenu({ part, rows, filters }: { part: PartId; rows: GapRow[]; filters: Filters }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const others = rows.filter((r) => passes(r, filters, part));
  const values = (PARTS[part].values as readonly string[]).filter((v) => v !== "none" || others.some((r) => PARTS[part].of(r) === "none"));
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
const filterSx: SystemStyleObject<Theme> = {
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

/* A value in a filter's menu, with how many gaps it would leave at the right. */
const filterItemSx: SystemStyleObject<Theme> = { justifyContent: "space-between", gap: 2, minWidth: 200 };

const countSx: SystemStyleObject<Theme> = { fontSize: 11, fontVariantNumeric: "tabular-nums", color: "text.disabled" };

/* A value in a filter's menu or a group's heading, in its color where it has one. */
function FilterValue({ part, value }: { part: PartId; value: string }) {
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
        {ORDERS.map((o) => (
          <MenuItem key={o} component="a" href={withParam("order", o === "risk" ? null : o)} selected={o === order}>
            {ORDER_NAMES[o]}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

/* The gaps' risk spread, under their count: the bar, then how many there are of each risk, each in its color, each showing only those. */
function GapSpread({ rows }: { rows: GapRow[] }) {
  const count = (v: Verdict) => rows.filter((r) => r.verdict === v).length;
  const parts = VERDICTS.filter((v) => count(v));
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 0.5 }}>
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
      <Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
        {parts.map((v) => (
          <Box
            component="a"
            key={v}
            href={withParam("verdict", v)}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.75,
              fontSize: 12.5,
              color: "text.secondary",
              textDecoration: "none",
              "&:hover": { color: "text.primary" },
              "& strong": { fontWeight: 700, color: VERDICT_COLOR[v] },
            }}
          >
            <RiskBars verdict={v} size="small" />
            <strong>{count(v)}</strong> {VERDICT_NAMES[v].name.toLowerCase()}
          </Box>
        ))}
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

/* A group of gaps under a heading, with how many and how they spread, its first few, then the rest on asking. */
function GapGroup({ head, state, rows, here }: { head: ReactNode; state: DocqetState; rows: GapRow[]; here?: string }) {
  return (
    <Box sx={groupSx}>
      <Box component="header" sx={groupHeadSx}>
        {head}
        <Count n={rows.length} />
        {rows.length > 1 ? (
          <Box component="span" sx={{ ml: "auto" }}>
            <RiskScore risk={acrossRows(rows)} of="this group" />
          </Box>
        ) : null}
      </Box>
      <GapTable state={state} rows={rows} first={8} here={here} bare />
    </Box>
  );
}

/*
 * Gaps as a table: each one's risk, opening how it's worked out, its impact,
 * likelihood and reach, the stability of the capability it scores highest
 * on, its kind and name, whether it breaks a claim, and what it's on. The
 * first `first`, then the rest on asking.
 */
function GapTable({ state, rows, first, here, bare = false }: { state: DocqetState; rows: GapRow[]; first: number; here?: string; bare?: boolean }) {
  return (
    <Box
      role="table"
      aria-label="Gaps"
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
        <span role="columnheader">Gap</span>
        <span role="columnheader">On</span>
      </Box>
      <ShowFirst n={first} total={rows.length} inline={bare}>
        {(n) => rows.slice(0, n).map((r) => <GapLine key={r.gap.id} state={state} row={r} here={here} />)}
      </ShowFirst>
    </Box>
  );
}

/*
 * A row of the table: on a desktop, a column for each part; from a tablet
 * down, the marks on one line over the gap and what it's on; on a phone,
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

function GapLine({ state, row: r, here }: { state: DocqetState; row: GapRow; here?: string }) {
  const { type, id } = subjectOf(r.gap);
  return (
    <Box role="row" sx={[trSx, { "&:hover": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 2.5%, transparent)` } }]}>
      <span role="cell">
        <GapRiskMark risk={r.gap.risk} on={r.on} />
      </span>
      <span role="cell">
        <ImpactBadge impact={r.impact} eyebrow="What's at stake in this gap" inButton />
      </span>
      <span role="cell">
        <JudgementBadge part="likelihood" value={r.likelihood} inButton />
      </span>
      <span role="cell">
        <JudgementBadge part="reach" value={r.reach} inButton />
      </span>
      <span role="cell">
        {r.on ? (
          <CapabilityStability level={r.on.capability.stability} name={r.on.capability.name} focusable={false} />
        ) : (
          <Box component="span" sx={{ color: "text.disabled" }}>
            –
          </Box>
        )}
      </span>
      <Box
        component="span"
        role="cell"
        sx={{ display: "flex", flexDirection: "column", minWidth: 0, flexBasis: "100%", gridColumn: { sm: "1 / -1", md: "auto" } }}
      >
        <Tooltip title={plainText(r.gap.description)}>
          <Box
            component="a"
            href={docHref("gap", r.gap.id)}
            sx={{ minWidth: 0, color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }}
          >
            <Excerpt text={r.gap.name} lines={1} />
          </Box>
        </Tooltip>
        <Box component="span" sx={{ display: "inline-flex", gap: 1, fontSize: 11.5, color: "text.disabled" }}>
          <span>{r.kind === "technical" ? "Technical" : "Product"}</span>
          {r.claim ? (
            <Box component="span" sx={{ fontWeight: 600, color: "warning.main" }}>
              Breaks a claim
            </Box>
          ) : null}
        </Box>
      </Box>
      {/* What it's on, and its initiatives, quieter here and lined up at the right. */}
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
        {here === id ? null : <SubjectLink state={state} type={type} id={id} quiet />}
        <GapInitiatives state={state} gap={r.gap} />
      </Box>
    </Box>
  );
}

/* A long list cut short: its first `n`, then a button for the rest. `inline` is the quieter line under a group. */
function ShowFirst({ n, total, inline = false, children }: { n: number; total: number; inline?: boolean; children: (shown: number) => ReactNode }) {
  const [all, setAll] = useState(false);
  const shown = all ? total : Math.min(n, total);
  return (
    <>
      {children(shown)}
      {shown < total ? (
        <Box component="button" type="button" onClick={() => setAll(true)} sx={[moreSx, inline && moreInlineSx]}>
          {inline ? `${total - shown} more gaps` : `Show all ${total} gaps`}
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
