// docqet:implements capability:choices component:tradeoffs-page
import { useState, type ReactNode } from "react";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import Box from "@mui/material/Box";
import ListSubheader from "@mui/material/ListSubheader";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import { LeftLabel } from "../../components/left/LeftMark";
import { Excerpt, plainText } from "../../components/markdown/Markdown";
import { SearchBox, ShowFirst, countSx, filterItemSx, filterSx, groupHeadSx, groupSx } from "../../components/risk/RiskList";
import { kindSx, onSx, rowSx, summarySx } from "../../components/risk/GapRows";
import { STRUCTURE_KINDS, STRUCTURE_NAMES, StructureHead, byStructure, capabilitiesOfSubject, type StructureKind } from "../../components/structure";
import { tradeoffKind } from "../../components/TradeoffRows";
import { tradeoffHref } from "../../components/Fields";
import { SubjectLink } from "../../components/SubjectLink";
import { visuallyHiddenSx } from "../../components/indexParts";
import { menuSlots } from "../../components/shell/ProductPicker";
import { Count, Empty, PageHeader, Section, Stat, View } from "../../components/shell/layout";
import { SIDES, SIDE_NAMES, navigate, sectionHref, sideOf, sideOfRef, sidedTitle, withParam, type Route, type Side } from "../../routes";
import { bySubject, subjectOf, type DocqetState, type Tradeoff } from "../../state";

/*
 * Every tradeoff showing: what was chosen on purpose, each with its
 * drawback, none of it left to do, so none of it carries risk. Listed by
 * what each is on, to search, narrow by kind, product or technical, and by
 * whether an open decision has reopened it, and group by kind or by the
 * area, feature, initiative or persona it's for. All of it is in the
 * address, as on the Gaps page. The side nav opens it on one side, as its
 * kind filter, and the title and figure follow that side.
 */
export default function TradeoffsPage({ state, route }: { state: DocqetState; route: Route }) {
  const side = sideOf(route);
  const all = side ? state.tradeoffs.filter((t) => sideOfRef(t.id) === side) : state.tradeoffs;
  const reopened = all.filter((t) => t.decisions.length).length;
  const title = sidedTitle(side, "tradeoffs");
  return (
    <View title={title} wide>
      <PageHeader
        title={title}
        lede={
          <>
            What was chosen on purpose, and what each gave up for it: none of it left to do, so none of it carries risk. What&rsquo;s missing is under{" "}
            <a href={sectionHref("gaps", { kind: side })}>{sidedTitle(side, "gaps")}</a>; what&rsquo;s still to decide, under{" "}
            <a href={sectionHref("decisions", { kind: side })}>{sidedTitle(side, "decisions")}</a>.
          </>
        }
        stats={
          <Stat
            wide
            label={
              <LeftLabel kind="tradeoff" size={13} hoverOnly>
                {title}
              </LeftLabel>
            }
            value={all.length || "None"}
            note={
              !all.length ? (
                "Nothing chosen on purpose written down"
              ) : reopened ? (
                <a href={withParam("standing", "reopened")}>{reopened} reopened by an open decision</a>
              ) : (
                "None reopened by an open decision"
              )
            }
          />
        }
      />
      <TradeoffList state={state} tradeoffs={state.tradeoffs} />
    </View>
  );
}

/* ——— Filters and order ——— */

type Standing = "reopened" | "settled";

/* What a row can be narrowed by, each value with its name, and the value a tradeoff has. */
const FILTERS = {
  kind: {
    label: "Kind",
    values: SIDE_NAMES as Record<Side, string>,
    of: (t: Tradeoff): string => sideOfRef(t.id),
  },
  standing: {
    label: "Standing",
    values: { reopened: "Reopened", settled: "Settled" } as Record<Standing, string>,
    of: (t: Tradeoff): string => (t.decisions.length ? "reopened" : "settled"),
  },
} as const;
type FilterId = keyof typeof FILTERS;
const FILTER_IDS = Object.keys(FILTERS) as FilterId[];
type Filters = Partial<Record<FilterId, string>>;

function filtersFrom(search: URLSearchParams): Filters {
  const out: Filters = {};
  for (const id of FILTER_IDS) {
    const v = search.get(id);
    if (v && v in FILTERS[id].values) out[id] = v;
  }
  return out;
}

const passes = (t: Tradeoff, filters: Filters, except?: FilterId) =>
  FILTER_IDS.every((id) => id === except || !filters[id] || FILTERS[id].of(t) === filters[id]);

/* How rows can be ordered: by what they're on, the usual way, by kind, or by the area, feature, initiative or persona they're for. */
const ORDERS = ["subject", "kind", ...STRUCTURE_KINDS] as const;
type Order = (typeof ORDERS)[number];
const ORDER_NAMES: Record<Order, string> = {
  subject: "What it's on",
  kind: "Kind",
  area: STRUCTURE_NAMES.area.one,
  feature: STRUCTURE_NAMES.feature.one,
  initiative: STRUCTURE_NAMES.initiative.one,
  persona: STRUCTURE_NAMES.persona.one,
};
const isStructure = (order: Order): order is StructureKind => (STRUCTURE_KINDS as readonly string[]).includes(order);

/* What a search matches: what was chosen, what it says, its drawback and benefit, and what it's on. */
const textOf = (state: DocqetState, t: Tradeoff) => {
  const { type, id } = subjectOf(t);
  const on = capabilitiesOfSubject(state, type, id).map((c) => c.name);
  return [t.name, t.id, t.description, t.drawback, t.benefit ?? "", ...on].map(plainText).join(" ").toLowerCase();
};

/* ——— The list ——— */

function TradeoffList({ state, tradeoffs }: { state: DocqetState; tradeoffs: Tradeoff[] }) {
  const search = new URLSearchParams(window.location.search);
  const query = search.get("q") ?? "";
  const filters = filtersFrom(search);
  const order: Order = (ORDERS as readonly string[]).includes(search.get("order") ?? "") ? (search.get("order") as Order) : "subject";
  const q = query.trim().toLowerCase();
  const typed = q ? tradeoffs.filter((t) => textOf(state, t).includes(q)) : tradeoffs;
  const shown = typed.filter((t) => passes(t, filters));
  const narrowed = FILTER_IDS.some((id) => filters[id]) || q !== "";
  const count = (n: number) => `${n} ${n === 1 ? "tradeoff" : "tradeoffs"}`;
  if (!tradeoffs.length) return <Empty>No tradeoffs written down.</Empty>;

  const groups: { key: string; head: ReactNode; items: Tradeoff[]; here?: string }[] = isStructure(order)
    ? byStructure(state, shown, (t) => capabilitiesOfSubject(state, subjectOf(t).type, subjectOf(t).id), order).map((g) => ({
        key: g.id ?? "none",
        head: <StructureHead kind={order} group={g} />,
        items: g.items,
      }))
    : order === "kind"
      ? SIDES.flatMap((k) => {
          const items = shown.filter((t) => FILTERS.kind.of(t) === k);
          return items.length
            ? [
                {
                  key: k,
                  head: (
                    <Box component="span" sx={{ fontWeight: 650 }}>
                      {FILTERS.kind.values[k]}
                    </Box>
                  ),
                  items,
                },
              ]
            : [];
        })
      : bySubject(shown).map((g) => ({
          key: `${g.type}:${g.id}`,
          head: <SubjectLink state={state} type={g.type} id={g.id} withLevel />,
          items: g.items,
          here: g.id,
        }));

  return (
    <>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 24px", mb: 1.5 }}>
        {/* What's typed is in the address, like the filters, replacing its entry so back doesn't step through each letter. */}
        <SearchBox value={query} onChange={(v) => navigate(withParam("q", v || null), true)} label="Search tradeoffs" />
        <OrderMenu order={order} />
      </Box>
      <Box role="group" aria-label="Filters" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, mb: 2.5 }}>
        <Box component="span" sx={{ mr: 0.5, typography: "overline", color: "text.disabled" }}>
          Filter
        </Box>
        {FILTER_IDS.map((id) => (
          <FilterMenu key={id} id={id} tradeoffs={typed} filters={filters} />
        ))}
        {narrowed ? (
          <Box component="a" href={clearHref()} sx={{ ml: 0.5, fontSize: 12.5, color: "primary.main" }}>
            Clear all
          </Box>
        ) : null}
        {/* How many the search and filters leave, said aloud as they change. */}
        <Box component="span" aria-live="polite" sx={visuallyHiddenSx}>
          {narrowed ? `${shown.length} of ${count(tradeoffs.length)} match` : count(tradeoffs.length)}
        </Box>
      </Box>
      <Section
        title="Tradeoffs"
        count={shown.length}
        note={
          shown.length
            ? isStructure(order)
              ? `By the ${STRUCTURE_NAMES[order].one.toLowerCase()} they're for. One that's for several shows in each.`
              : order === "kind"
                ? "By kind: product ones on features and capabilities, technical ones on mechanisms and components."
                : "By what each is on. Open one to see its drawback beside its benefit."
            : undefined
        }
      >
        {!shown.length ? (
          <Empty>No tradeoffs match.</Empty>
        ) : (
          groups.map((g) => (
            <Box key={g.key} sx={groupSx}>
              <Box component="header" sx={groupHeadSx}>
                {g.head}
                <Count n={g.items.length} />
              </Box>
              <Box component="ul">
                <ShowFirst n={8} total={g.items.length} many="tradeoffs" inline>
                  {(n) => g.items.slice(0, n).map((t) => <TradeoffLine key={t.id} state={state} tradeoff={t} here={g.here} />)}
                </ShowFirst>
              </Box>
            </Box>
          ))
        )}
      </Section>
    </>
  );
}

/* One tradeoff: its kind, what was chosen, opening its page, with its drawback under it, and what it's on unless that's its group. */
function TradeoffLine({ state, tradeoff: t, here }: { state: DocqetState; tradeoff: Tradeoff; here?: string }) {
  const subject = subjectOf(t);
  return (
    <Box component="li" sx={[rowSx(true, false), { pl: 1.75, "& + &": { borderTop: 1, borderColor: "divider" } }]}>
      <Box component="span" sx={kindSx}>
        {tradeoffKind(t)}
      </Box>
      <Box component="span" sx={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
          <Tooltip title={plainText(t.description)}>
            <Box component="a" href={tradeoffHref(t)} sx={summarySx}>
              <Excerpt text={t.name} lines={{ xs: 3, sm: 1 }} />
            </Box>
          </Tooltip>
          {t.decisions.length ? (
            <Box component="span" sx={{ flex: "none", fontSize: 11, fontWeight: 600, color: "primary.main" }}>
              Reopened
            </Box>
          ) : null}
        </Box>
        <Box component="span" sx={{ minWidth: 0, fontSize: 12.5, color: "text.secondary" }}>
          <Excerpt text={t.drawback} lines={1} />
        </Box>
      </Box>
      <Box component="span" sx={onSx}>
        {here === subject.id ? null : <SubjectLink state={state} type={subject.type} id={subject.id} quiet />}
      </Box>
    </Box>
  );
}

/* The address with the search and every filter cleared, keeping the order and the scope. */
function clearHref() {
  const params = new URLSearchParams(window.location.search);
  for (const id of FILTER_IDS) params.delete(id);
  params.delete("q");
  return `?${params}`;
}

/* A filter, as a button saying its value, opening each value with how many it would leave given the search and the other filter. */
function FilterMenu({ id, tradeoffs, filters }: { id: FilterId; tradeoffs: Tradeoff[]; filters: Filters }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const others = tradeoffs.filter((t) => passes(t, filters, id));
  const values = FILTERS[id].values as Record<string, string>;
  const value = filters[id];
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
        {FILTERS[id].label}
        {value ? <strong>{values[value]}</strong> : null}
        <ExpandMoreRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
      </Box>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} slotProps={menuSlots(anchor)}>
        <MenuItem component="a" href={withParam(id, null)} selected={!value} sx={filterItemSx}>
          <span>Any</span>
          <Box component="span" sx={countSx}>
            {others.length}
          </Box>
        </MenuItem>
        {Object.entries(values).map(([v, name]) => (
          <MenuItem key={v} component="a" href={withParam(id, v)} selected={value === v} sx={filterItemSx}>
            <span>{name}</span>
            <Box component="span" sx={countSx}>
              {others.filter((t) => FILTERS[id].of(t) === v).length}
            </Box>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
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
        {(["subject", "kind"] as const).map((o) => (
          <MenuItem key={o} component="a" href={withParam("order", o === "subject" ? null : o)} selected={o === order}>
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
