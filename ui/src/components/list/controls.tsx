import { useEffect, useRef, useState, type ChangeEvent, type MouseEvent, type ReactNode } from "react";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import Box from "@mui/material/Box";
import ListSubheader from "@mui/material/ListSubheader";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { menuSlots } from "../shell/ProductPicker";
import { go, withParams } from "../../routes";

/*
 * The toolbar every list and table shares, and what it keeps in the
 * address: what's typed (`q`), the order (`order`), each filter by its own
 * name, and the page (`page`). A listing given a `name` prefixes each, as
 * `rules-page`, so two on one page keep apart. Any change but the page's
 * goes back to the first page.
 */

/*
 * One filter: its address name, its label, its values first to last, and the
 * value a row has, or each of them. `optional` values are offered only where
 * a row has them. `fallback` is the value it has until the reader chooses
 * another, or any, which the address then says.
 */
export type ListFilter<T> = {
  id: string;
  label: string;
  /* Shown before the label while no value is chosen. */
  icon?: ReactNode;
  values: readonly string[];
  optional?: readonly string[];
  name: (value: string) => ReactNode;
  of: (row: T) => string | string[];
  fallback?: string;
};

/* Any of a filter's values, as the address says it for one with a fallback. */
const ANY = "any";

/* The value a filter has: the address's, or its fallback. Undefined for any. */
export function chosenIn<T>(filter: ListFilter<T>, prefix: string | undefined, params: URLSearchParams): string | undefined {
  const value = params.get(paramName(prefix, filter.id));
  return value && (value === ANY || filter.values.includes(value)) ? (value === ANY ? undefined : value) : filter.fallback;
}

const has = <T,>(filter: ListFilter<T>, row: T, value: string) => {
  const of = filter.of(row);
  return typeof of === "string" ? of === value : of.includes(value);
};

/* One order: how rows are sorted, or grouped, with what the section's note says while it's chosen. `section` puts it under a subheading in the menu. */
export type ListOrder<T, G> = {
  id: string;
  name: string;
  section?: string;
  note?: ReactNode;
  sort?: (a: T, b: T) => number;
  groups?: (rows: T[]) => G[];
};

/* A list param's name in the address, prefixed for a named listing. */
export const paramName = (prefix: string | undefined, key: string) => (prefix ? `${prefix}-${key}` : key);

/* The address with some list params changed, null removing one. Any change but the page's goes back to the first page. */
export function listHref(prefix: string | undefined, changes: Record<string, string | null>): string {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) params.delete(paramName(prefix, key));
    else params.set(paramName(prefix, key), value);
  }
  if (!("page" in changes)) params.delete(paramName(prefix, "page"));
  return withParams(params);
}

/* Whether a row passes every chosen filter, leaving out `except`, so a filter's own counts show what choosing each value would leave. */
export const passes = <T,>(row: T, filters: ListFilter<T>[], chosen: Record<string, string>, except?: string) =>
  filters.every((f) => f.id === except || !chosen[f.id] || has(f, row, chosen[f.id]));

/*
 * What a click on a row does: opens `href`, as its title's link would,
 * peeking at it on a doc's page (see `go`),
 * unless it landed on something of its own inside the row, such as another
 * link, a button or a popover's mark, or on a popover the row opened, or
 * the reader was selecting text. With a modifier key or the middle button
 * it opens in a new tab, as a link would.
 */
const INTERACTIVE = "a, button, input, select, textarea, label, summary, [role=button], [role=link], [role=menuitem], [tabindex]:not([tabindex='-1'])";

export function rowLink(href: string) {
  const open = (e: MouseEvent<HTMLElement>, newTab: boolean) => {
    const target = e.target as Element;
    if (e.defaultPrevented || !e.currentTarget.contains(target)) return;
    const hit = target.closest(INTERACTIVE);
    if (hit && e.currentTarget.contains(hit)) return;
    if (window.getSelection()?.toString()) return;
    if (newTab) window.open(href, "_blank", "noopener");
    else go(href, e.currentTarget.closest("[data-peek]")?.getAttribute("data-peek") ?? null);
  };
  return {
    onClick: (e: MouseEvent<HTMLElement>) => {
      if (e.button === 0) open(e, e.metaKey || e.ctrlKey || e.shiftKey);
    },
    onAuxClick: (e: MouseEvent<HTMLElement>) => {
      if (e.button === 1) open(e, true);
    },
  };
}

/* A row that opens its page on a click: the pointer says so, and it lights faintly under it. */
export const clickableSx: SystemStyleObject<Theme> = {
  cursor: "pointer",
  "&:hover": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 2.5%, transparent)` },
};

/*
 * A box to search the rows by typing. It shows each keystroke, and puts
 * what's typed in the address once typing pauses, trimmed, replacing the
 * entry so back doesn't step through each letter.
 */
export function SearchBox({ value: committed, onCommit, label }: { value: string; onCommit: (value: string) => void; label: string }) {
  const [value, setValue] = useState(committed);
  const [was, setWas] = useState(committed);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /* The address changed under it, such as Clear all: show what it says now. */
  if (committed !== was) {
    setWas(committed);
    if (committed !== value.trim()) setValue(committed);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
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
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          const next = e.target.value;
          setValue(next);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => onCommit(next.trim()), 300);
        }}
        sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, bgcolor: "transparent", color: "text.primary", font: "inherit", fontSize: 13.5 }}
      />
    </Box>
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
  "& strong": { display: "inline-flex", alignItems: "center", fontWeight: 650, color: "text.primary" },
  "&[data-on]": {
    color: "primary.main",
    bgcolor: "surface.accentSoft",
    borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 45%, transparent)`,
    "& strong": { color: "primary.main" },
  },
};

/* A value in a filter's menu, with how many rows it would leave at the right. */
const filterItemSx: SystemStyleObject<Theme> = { justifyContent: "space-between", gap: 2, minWidth: 200 };

const countSx: SystemStyleObject<Theme> = { fontSize: 11, fontVariantNumeric: "tabular-nums", color: "text.disabled" };

/* A filter, as a button saying its value, opening each value with how many rows it would leave given the search and the other filters. */
export function FilterMenu<T>({
  prefix,
  filter,
  rows,
  filters,
  chosen,
}: {
  prefix?: string;
  filter: ListFilter<T>;
  rows: T[];
  filters: ListFilter<T>[];
  chosen: Record<string, string>;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const others = rows.filter((r) => passes(r, filters, chosen, filter.id));
  const value = chosen[filter.id];
  const values = filter.values.filter((v) => !filter.optional?.includes(v) || v === value || others.some((r) => has(filter, r, v)));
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
        {!value ? filter.icon : null}
        {filter.label}
        {value ? <strong>{filter.name(value)}</strong> : null}
        <ExpandMoreRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
      </Box>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} slotProps={menuSlots(anchor)}>
        <MenuItem component="a" href={listHref(prefix, { [filter.id]: filter.fallback ? ANY : null })} selected={!value} sx={filterItemSx}>
          <span>Any</span>
          <Box component="span" sx={countSx}>
            {others.length}
          </Box>
        </MenuItem>
        {values.map((v) => (
          <MenuItem key={v} component="a" href={listHref(prefix, { [filter.id]: v === filter.fallback ? null : v })} selected={value === v} sx={filterItemSx}>
            {filter.name(v)}
            <Box component="span" sx={countSx}>
              {others.filter((r) => has(filter, r, v)).length}
            </Box>
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

/* The order, as a button saying it, opening each order there is: those under no subheading first, then each subheading's. The first is the default, so it leaves the address. */
export function OrderMenu<T, G>({ prefix, orders, order }: { prefix?: string; orders: ListOrder<T, G>[]; order: ListOrder<T, G> }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const sections = [...new Set(orders.flatMap((o) => (o.section ? [o.section] : [])))];
  const item = (o: ListOrder<T, G>) => (
    <MenuItem key={o.id} component="a" href={listHref(prefix, { order: o === orders[0] ? null : o.id })} selected={o === order}>
      {o.name}
    </MenuItem>
  );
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
        <strong>{order.name}</strong>
        <ExpandMoreRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
      </Box>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} slotProps={menuSlots(anchor)}>
        {orders.filter((o) => !o.section).map(item)}
        {sections.flatMap((s) => [
          <ListSubheader key={`section:${s}`} sx={{ lineHeight: "32px", typography: "overline", color: "text.disabled", bgcolor: "transparent" }}>
            {s}
          </ListSubheader>,
          ...orders.filter((o) => o.section === s).map(item),
        ])}
      </Menu>
    </>
  );
}
