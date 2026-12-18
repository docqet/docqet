import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Pagination from "@mui/material/Pagination";
import PaginationItem from "@mui/material/PaginationItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { Term } from "../term/Term";
import type { TermRef } from "../../guide";
import { Count, Empty, Section } from "../shell/layout";
import { visuallyHiddenSx, wideOnlySx, numSx } from "../indexParts";
import { navigate } from "../../routes";
import { FilterMenu, OrderMenu, SearchBox, chosenIn, clickableSx, listHref, paramName, passes, rowLink, type ListFilter, type ListOrder } from "./controls";

export type { ListFilter, ListOrder } from "./controls";
export { rowLink } from "./controls";

/*
 * Every list and table in the UI, the same way: a toolbar to search, order
 * and filter, all kept in the address; the rows in one card, a table's or a
 * list's, grouped under shaded bands when the order groups them; and a page
 * of 25 at a time, with where it is in the whole at the foot. Which shape a
 * page takes is set by what it's for: a table when people compare rows on
 * the same figures, given `columns`; a list when people read each row's
 * words, given `item`, which fills the same slots in every list. A click
 * anywhere on a row opens its page.
 */

/* What's listed, in words, for counts and empty lines. `none` is for words "No <many> match" doesn't fit. */
export type ListOf = { one: string; many: string; none?: string };

/*
 * A group of rows under a shaded band: its heading, a figure at the band's
 * right, and, in a table, the band's own cells under the columns, such as a
 * feature's maturity under Stability. Groups can hold groups, after their
 * own rows. `empty` is said under one with nothing in it, unless the list is
 * narrowed. `here` is what the group is of, such as the doc its rows are on,
 * for rows to leave out. With `href`, a click on the band opens it.
 */
export type ListGroup<T> = {
  key: string;
  head: ReactNode;
  figure?: ReactNode;
  cells?: Record<string, ReactNode>;
  rows: T[];
  groups?: ListGroup<T>[];
  empty?: ReactNode;
  here?: string;
  href?: string;
};

/* What a row knows about where it is: the group it's in, if any. */
export type RowContext = { here?: string };

/* A table's column: its heading, as a Term where it's one of Docqet's words, how it aligns, its width, whether a phone leaves it out, and its cell. */
export type ListColumn<T> = {
  id: string;
  head: ReactNode;
  term?: TermRef;
  align?: "right";
  width?: number | string;
  wide?: boolean;
  cell: (row: T, at: RowContext) => ReactNode;
};

/*
 * A list item's slots, the same in every list: `lead`, a mark at a fixed
 * width that matches the list's order; `title`, its name, the link to its
 * page; `tags`, short status words after it; `body`, its own words, two
 * lines at most; `meta`, a quiet line saying what it's on and the like;
 * `figure`, one figure at the right; and `under`, anything it holds that's
 * open under it, such as a group's own rows.
 */
export type ListItem = {
  lead?: ReactNode;
  title: ReactNode;
  tip?: string;
  tags?: ReactNode;
  body?: ReactNode;
  meta?: ReactNode;
  figure?: ReactNode;
  under?: ReactNode;
};

type Shape<T> =
  | { columns: ListColumn<T>[]; item?: never }
  | {
      columns?: never;
      item: (row: T, at: RowContext) => ListItem;
      /* The lead's and figure's widths, the same down the list. */
      leadWidth?: number;
      figureWidth?: number;
    };

export type ListingProps<T> = Shape<T> & {
  rows: T[];
  rowKey: (row: T) => string;
  /* Its page, which a click anywhere on the row opens; undefined for a row with none, such as a finding about something that isn't showing. A row of two docs can open the one its group isn't. */
  href: (row: T, at: RowContext) => string | undefined;
  of: ListOf;
  /* The section's title, with its count; the rows' own name by default. Null for none, where the page already says what they are, such as a tab. */
  title?: ReactNode | null;
  term?: TermRef;
  /* The section's note, while the order has none of its own. */
  note?: ReactNode;
  /* What a search matches. Without it there's no search box. */
  search?: (row: T) => string;
  filters?: ListFilter<T>[];
  /* The first is the default. Without any, rows stay in the order given. */
  orders?: ListOrder<T, ListGroup<T>>[];
  /* What sits between the toolbar and the rows, given every row the search and filters leave, such as what can be done with those selected. */
  over?: (shown: T[]) => ReactNode;
  /* What to say when nothing's written down; "No <many> written down yet." by default. */
  empty?: ReactNode;
  /* Prefixes its params in the address, for a page with more than one. */
  name?: string;
  pageSize?: number;
};

export const PAGE_SIZE = 25;

/* One row in the order shown, with the groups it's under, outermost first. A null row says its innermost group is empty. */
type Entry<T> = { path: ListGroup<T>[]; row: T | null };

/* The groups' rows in the order shown, noting where each group starts and how many rows it holds, its own groups' included. */
function flatten<T>(groups: ListGroup<T>[], narrowed: boolean) {
  const entries: Entry<T>[] = [];
  const first = new Map<ListGroup<T>, number>();
  const counts = new Map<ListGroup<T>, number>();
  const walk = (gs: ListGroup<T>[], path: ListGroup<T>[]) => {
    for (const g of gs) {
      const at = [...path, g];
      const before = entries.length;
      for (const row of g.rows) {
        entries.push({ path: at, row });
        for (const p of at) counts.set(p, (counts.get(p) ?? 0) + 1);
      }
      walk(g.groups ?? [], at);
      if (entries.length === before && g.empty && !narrowed) entries.push({ path: at, row: null });
      if (entries.length > before) first.set(g, before);
    }
  };
  walk(groups, []);
  return { entries, first, counts };
}

/* What a page of entries draws: a band for each group as it starts or carries on from the page before, then its rows. */
type Part<T> =
  | { kind: "band"; group: ListGroup<T>; depth: number; continued: boolean }
  | { kind: "row"; row: T; depth: number; here?: string }
  | { kind: "empty"; group: ListGroup<T>; depth: number };

function partsOf<T>(slice: Entry<T>[], first: Map<ListGroup<T>, number>, start: number): Part<T>[] {
  const parts: Part<T>[] = [];
  let prev: ListGroup<T>[] = [];
  for (const e of slice) {
    let d = 0;
    while (d < e.path.length && d < prev.length && e.path[d] === prev[d]) d++;
    for (let i = d; i < e.path.length; i++) parts.push({ kind: "band", group: e.path[i], depth: i, continued: (first.get(e.path[i]) ?? start) < start });
    const inner = e.path.at(-1);
    parts.push(e.row === null ? { kind: "empty", group: inner!, depth: e.path.length } : { kind: "row", row: e.row, depth: e.path.length, here: inner?.here });
    prev = e.path;
  }
  return parts;
}

/* What makes a row open its page on a click, if it has one. */
const linkOf = (href: string | undefined) => (href ? rowLink(href) : {});

/* How far a row is set in under nested groups: not at all under one level, a step a level under more. */
const indent = (depth: number) => (depth >= 2 ? depth * 2 : 0);

export function Listing<T>(props: ListingProps<T>) {
  const { rows, rowKey, href, of, search, filters = [], orders = [], name, pageSize = PAGE_SIZE } = props;
  const params = new URLSearchParams(window.location.search);
  const query = params.get(paramName(name, "q")) ?? "";
  const chosen: Record<string, string> = {};
  for (const f of filters) {
    const v = chosenIn(f, name, params);
    if (v) chosen[f.id] = v;
  }
  const order = orders.find((o) => o.id === params.get(paramName(name, "order"))) ?? orders[0];
  const q = query.trim().toLowerCase();
  /* The filters' counts follow what's typed, so each says what choosing it would leave. */
  const typed = q && search ? rows.filter((r) => search(r).toLowerCase().includes(q)) : rows;
  const shown = typed.filter((r) => passes(r, filters, chosen));
  const narrowed = q !== "" || filters.some((f) => chosen[f.id] !== f.fallback);
  const words = (n: number) => `${n} ${n === 1 ? of.one : of.many}`;

  if (!rows.length) return <Empty>{props.empty ?? `No ${of.many} written down yet.`}</Empty>;

  const grouped = order?.groups ? flatten(order.groups(shown), narrowed) : null;
  const entries: Entry<T>[] = grouped ? grouped.entries : (order?.sort ? [...shown].sort(order.sort) : shown).map((row) => ({ path: [], row }));
  const pages = Math.max(1, Math.ceil(entries.length / pageSize));
  const page = Math.min(Math.max(Math.trunc(Number(params.get(paramName(name, "page")))) || 1, 1), pages);
  const start = (page - 1) * pageSize;
  const slice = entries.slice(start, start + pageSize);
  const parts = partsOf(slice, grouped?.first ?? new Map(), start);
  const countOf = (g: ListGroup<T>) => grouped?.counts.get(g) ?? g.rows.length;

  const clear = listHref(name, { q: null, ...Object.fromEntries(filters.map((f) => [f.id, null])) });
  const toolbar =
    search || orders.length > 1 || filters.length ? (
      <>
        {search || orders.length > 1 ? (
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 24px", mb: 1.5 }}>
            {search ? <SearchBox value={query} onCommit={(v) => navigate(listHref(name, { q: v || null }), true)} label={`Search ${of.many}`} /> : null}
            {orders.length > 1 && order ? <OrderMenu prefix={name} orders={orders} order={order} /> : null}
          </Box>
        ) : null}
        {filters.length ? (
          <Box role="group" aria-label="Filters" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, mb: 1.5 }}>
            <Box component="span" sx={{ mr: 0.5, typography: "overline", color: "text.disabled" }}>
              Filter
            </Box>
            {filters.map((f) => (
              <FilterMenu key={f.id} prefix={name} filter={f} rows={typed} filters={filters} chosen={chosen} />
            ))}
            {narrowed ? (
              <Box component="a" href={clear} sx={{ ml: 0.5, fontSize: 12.5, color: "primary.main" }}>
                Clear all
              </Box>
            ) : null}
          </Box>
        ) : null}
        {/* How many the search and filters leave, said aloud as they change. */}
        <Box component="span" aria-live="polite" sx={visuallyHiddenSx}>
          {narrowed ? `${shown.length} of ${words(rows.length)} match` : words(rows.length)}
        </Box>
        <Box sx={{ mb: 1 }} />
      </>
    ) : null;

  const results = !shown.length ? (
    <Empty>
      {of.none ?? `No ${of.many} match.`} {/* With only fallbacks narrowing it, there's nothing to clear, so it shows what they leave out. */}
      <Box
        component="a"
        href={narrowed ? clear : listHref(name, Object.fromEntries(filters.map((f) => [f.id, f.fallback ? "any" : null])))}
        sx={{ color: "primary.main" }}
      >
        {narrowed ? "Clear all" : "Show all"}
      </Box>
    </Empty>
  ) : (
    <Box sx={cardSx}>
      {props.columns ? (
        <TableParts columns={props.columns} parts={parts} rowKey={rowKey} href={href} countOf={countOf} />
      ) : (
        <ListParts item={props.item} leadWidth={props.leadWidth} figureWidth={props.figureWidth} parts={parts} rowKey={rowKey} href={href} countOf={countOf} />
      )}
      <Pager prefix={name} page={page} pages={pages} start={start} shown={slice.length} total={entries.length} />
    </Box>
  );

  const body = (
    <>
      {toolbar}
      {props.over?.(shown)}
      {results}
    </>
  );
  if (props.title === null) return body;
  return (
    <Section
      title={props.title ?? of.many[0].toUpperCase() + of.many.slice(1)}
      term={props.term}
      count={shown.length}
      note={shown.length ? (order?.note ?? props.note) : undefined}
    >
      {body}
    </Section>
  );
}

/* The card the rows are in: on the paper, ruled, its corners rounded. */
const cardSx: SystemStyleObject<Theme> = { bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px", overflow: "hidden" };

/* A group's band: shaded, the outermost a little more. */
const bandSx = (depth: number): SystemStyleObject<Theme> => ({
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} ${depth ? 2 : 3.5}%, transparent)`,
});

/* A band's heading: what the group is, how many it holds, and, carrying on from the page before, that it continues. */
function BandHead<T>({ part, count }: { part: Extract<Part<T>, { kind: "band" }>; count: number }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px", minWidth: 0, fontWeight: 650 }}>
      {part.group.head}
      <Count n={count} />
      {part.continued ? (
        <Box component="span" sx={{ fontSize: 12, fontWeight: 500, color: "text.disabled" }}>
          continued
        </Box>
      ) : null}
    </Box>
  );
}

function TableParts<T>({
  columns,
  parts,
  rowKey,
  href,
  countOf,
}: {
  columns: ListColumn<T>[];
  parts: Part<T>[];
  rowKey: (row: T) => string;
  href: (row: T, at: RowContext) => string | undefined;
  countOf: (g: ListGroup<T>) => number;
}) {
  const cellSx = (c: ListColumn<T>): SystemStyleObject<Theme>[] => [
    ...(c.wide ? [wideOnlySx] : []),
    ...(c.align === "right" ? [numSx] : []),
    ...(c.width !== undefined ? [{ width: c.width }] : []),
  ];
  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            {columns.map((c) => (
              /* Headings stay on one line, so each sits level with the others and over its column. */
              <TableCell key={c.id} align={c.align} sx={[...cellSx(c), { whiteSpace: "nowrap" }]}>
                {c.term ? (
                  <Term id={c.term} hoverOnly>
                    {c.head}
                  </Term>
                ) : (
                  c.head
                )}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {parts.map((p, i) => {
            if (p.kind === "band") {
              const link = p.group.href ? rowLink(p.group.href) : null;
              const head = <BandHead part={p} count={countOf(p.group)} />;
              return (
                <TableRow key={`band:${p.group.key}:${i}`} {...link} sx={[bandSx(p.depth), ...(link ? [clickableSx] : [])]}>
                  {p.group.cells ? (
                    columns.map((c, n) => (
                      <TableCell key={c.id} align={c.align} sx={[...cellSx(c), n === 0 ? { pl: `${12 + p.depth * 16}px` } : {}]}>
                        {n === 0 ? head : p.group.cells![c.id]}
                      </TableCell>
                    ))
                  ) : (
                    <TableCell colSpan={columns.length}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, pl: `${p.depth * 16}px` }}>
                        {head}
                        {p.group.figure ? (
                          <Box component="span" sx={{ ml: "auto" }}>
                            {p.group.figure}
                          </Box>
                        ) : null}
                      </Box>
                    </TableCell>
                  )}
                </TableRow>
              );
            }
            if (p.kind === "empty")
              return (
                <TableRow key={`empty:${p.group.key}:${i}`}>
                  <TableCell colSpan={columns.length} sx={{ pl: `${12 + indent(p.depth) * 8}px`, color: "text.secondary" }}>
                    {p.group.empty}
                  </TableCell>
                </TableRow>
              );
            return (
              <TableRow
                key={`${rowKey(p.row)}:${i}`}
                {...linkOf(href(p.row, { here: p.here }))}
                sx={href(p.row, { here: p.here }) ? { cursor: "pointer" } : undefined}
              >
                {columns.map((c, n) => (
                  <TableCell key={c.id} align={c.align} sx={[...cellSx(c), n === 0 && p.depth >= 2 ? { pl: `${12 + indent(p.depth) * 8}px` } : {}]}>
                    {c.cell(p.row, { here: p.here })}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function ListParts<T>({
  item,
  leadWidth = 64,
  figureWidth,
  parts,
  rowKey,
  href,
  countOf,
}: {
  item: (row: T, at: RowContext) => ListItem;
  leadWidth?: number;
  figureWidth?: number;
  parts: Part<T>[];
  rowKey: (row: T) => string;
  href: (row: T, at: RowContext) => string | undefined;
  countOf: (g: ListGroup<T>) => number;
}) {
  const ruleSx: SystemStyleObject<Theme> = { "& + &": { borderTop: 1, borderColor: "divider" } };
  return (
    <Box component="ul">
      {parts.map((p, i) => {
        if (p.kind === "band") {
          const link = p.group.href ? rowLink(p.group.href) : null;
          return (
            <Box
              component="li"
              key={`band:${p.group.key}:${i}`}
              {...link}
              sx={[
                ruleSx,
                bandSx(p.depth),
                { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px", py: 1.25, pr: 1.75, pl: `${14 + p.depth * 16}px` },
                ...(link ? [clickableSx] : []),
              ]}
            >
              <BandHead part={p} count={countOf(p.group)} />
              {p.group.figure ? (
                <Box component="span" sx={{ ml: "auto" }}>
                  {p.group.figure}
                </Box>
              ) : null}
            </Box>
          );
        }
        if (p.kind === "empty")
          return (
            <Box component="li" key={`empty:${p.group.key}:${i}`} sx={[ruleSx, { py: 1.25, px: 1.75, fontSize: 13, color: "text.secondary" }]}>
              {p.group.empty}
            </Box>
          );
        return (
          <ListLine
            key={`${rowKey(p.row)}:${i}`}
            item={item(p.row, { here: p.here })}
            href={href(p.row, { here: p.here })}
            leadWidth={leadWidth}
            figureWidth={figureWidth}
            sx={[ruleSx, { pl: `${14 + indent(p.depth) * 8}px` }]}
          />
        );
      })}
    </Box>
  );
}

/*
 * One list item: the lead at the left, then the title with its tags, the
 * body under it and the meta line under that, and the figure at the right;
 * on a phone the figure goes under the meta line.
 */
export function ListLine({
  item,
  href,
  leadWidth = 64,
  figureWidth,
  sx = [],
}: {
  item: ListItem;
  href?: string;
  leadWidth?: number;
  figureWidth?: number;
  sx?: SystemStyleObject<Theme>[];
}) {
  const figure = figureWidth ? `${figureWidth}px` : "auto";
  return (
    <Box
      component="li"
      {...linkOf(href)}
      sx={[
        {
          display: "grid",
          gridTemplateColumns: { xs: `${leadWidth}px minmax(0, 1fr)`, sm: `${leadWidth}px minmax(0, 1fr) ${figure}` },
          alignItems: "start",
          columnGap: 1.5,
          rowGap: 0.5,
          py: 1.25,
          pr: 1.75,
          fontSize: 13.5,
        },
        ...(href ? [clickableSx] : []),
        ...sx,
      ]}
    >
      {/* The lead sits level with the title's line: a mark loses the nudge down it has beside text. */}
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", minHeight: 20, minWidth: 0, "& .sc-standing": { mt: 0 } }}>
        {item.lead}
      </Box>
      <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
        <Box component="span" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "2px 8px", minWidth: 0 }}>
          <Tooltip title={item.tip ?? ""} disableHoverListener={!item.tip}>
            {href ? (
              <Box
                component="a"
                href={href}
                sx={{ minWidth: 0, maxWidth: "100%", fontWeight: 600, color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }}
              >
                {item.title}
              </Box>
            ) : (
              <Box component="span" sx={{ minWidth: 0, maxWidth: "100%", fontWeight: 600 }}>
                {item.title}
              </Box>
            )}
          </Tooltip>
          {item.tags}
        </Box>
        {item.body ? (
          <Box
            component="span"
            sx={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 13, color: "text.secondary" }}
          >
            {item.body}
          </Box>
        ) : null}
        {item.meta ? (
          <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 12, color: "text.disabled" }}>
            {item.meta}
          </Box>
        ) : null}
      </Box>
      {item.figure ? (
        <Box
          component="span"
          sx={{
            gridColumn: { xs: 2, sm: 3 },
            justifySelf: { xs: "start", sm: "end" },
            display: "inline-flex",
            alignItems: "center",
            minHeight: 20,
            whiteSpace: "nowrap",
          }}
        >
          {item.figure}
        </Box>
      ) : null}
      {item.under ? <Box sx={{ gridColumn: "2 / -1", minWidth: 0 }}>{item.under}</Box> : null}
    </Box>
  );
}

/* Where this page is in the whole, "26–50 of 132", and the pages, as links, so back steps through them. None when everything fits on one. */
function Pager({ prefix, page, pages, start, shown, total }: { prefix?: string; page: number; pages: number; start: number; shown: number; total: number }) {
  if (pages <= 1) return null;
  return (
    <Box
      component="nav"
      aria-label="Pages"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 1,
        px: 1.75,
        py: 1,
        borderTop: 1,
        borderColor: "divider",
      }}
    >
      <Box component="span" sx={{ fontSize: 12.5, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
        {start + 1}–{start + shown} of {total}
      </Box>
      <Pagination
        page={page}
        count={pages}
        size="small"
        siblingCount={1}
        renderItem={(item) =>
          item.page === null || item.disabled || item.selected ? (
            <PaginationItem {...item} />
          ) : (
            <PaginationItem {...item} component="a" href={listHref(prefix, { page: item.page === 1 ? null : String(item.page) })} />
          )
        }
      />
    </Box>
  );
}
