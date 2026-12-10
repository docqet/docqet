import { useEffect, type ReactNode } from "react";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { Term } from "../term/Term";
import { DetailsPopover, NoPopovers } from "../popovers/DetailsPopover";
import { TermDetails } from "../popovers/TermDetails";
import type { TermRef } from "../../guide";
import { withParams, type Route } from "../../routes";

/*
 * The parts every view is built from, so each one reads the same way:
 *
 * - View: the scrolling area, its content in a column of readable width.
 * - PageHeader: what this is, in a breadcrumb, a kind, a name and a sentence,
 *   then how it's doing, as a strip of Stats.
 * - Tabs: which part of it to read, kept in the address as `&tab=<id>`.
 * - Section: a titled part of a page, with how many it holds.
 * - Empty: what shows when there's nothing to list.
 *
 * Summary first, details on demand: a page leads with its header, and a count
 * links to where those things are listed rather than listing them inline.
 *
 * Where a label is one of Docqet's words, such as Rules or Readiness, `term`
 * makes it a Term, opening what the word means on hover. It's hover only, so
 * a tap or click still does what the tab or tile does.
 */

/* A label, as a Term when it's one of Docqet's words. */
const labelled = (label: ReactNode, term?: TermRef) =>
  term ? (
    <Term id={term} hoverOnly>
      {label}
    </Term>
  ) : (
    label
  );

/* A view's scrolling area. `wide` lets a table use the whole width. Sets the tab's title. `data-view` marks it for a doc page to scroll back to its top. */
export function View({ title, wide = false, children }: { title: string; wide?: boolean; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} · Docqet`;
  }, [title]);
  return (
    <Box data-view sx={{ height: "100%", overflowY: "auto" }}>
      <Box sx={{ maxWidth: wide ? "none" : 1120, mx: "auto", px: { xs: 2, sm: 4 }, pt: { xs: 2.5, sm: 3.5 }, pb: 8 }}>{children}</Box>
    </Box>
  );
}

/*
 * Where a page sits: its trail, ways to other pages as links, so they move
 * rather than peek. Nothing shows when there's no trail.
 */
export function TrailRow({ children }: { children?: ReactNode }) {
  return (
    <Box
      data-navigate
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "4px 16px",
        "&:empty": { display: "none" },
        "& a": { color: "inherit", textDecoration: "none", "&:hover": { color: "primary.main" } },
      }}
    >
      {children ? (
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", fontSize: 12.5, color: "text.secondary" }}>{children}</Box>
      ) : null}
    </Box>
  );
}

/*
 * The top of a page. `icon` sits before the name, such as a doc's KindMark,
 * so a doc's kind reads as part of its name and not as one more step of the
 * trail; `kind` is a small label over the name, for a page that isn't one
 * doc, such as "Across Docqet"; `trail` the breadcrumb above it, such as its
 * area and feature, as links; `lede` its one sentence; `marks` what sits
 * beside the name, such as its stability level; `stats` a row of Stat tiles
 * under it; `actions` anything at the far right. The name is the page's one
 * h1. `focal` is a doc's page, whose lede is what it is, said at reading
 * size right under its name as what the page is about, its figures and
 * trail laid out by the page around it (see DocBody).
 */

export function PageHeader({
  icon,
  kind,
  trail,
  title,
  lede,
  marks,
  stats,
  actions,
  focal = false,
}: {
  icon?: ReactNode;
  kind?: ReactNode;
  trail?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  marks?: ReactNode;
  stats?: ReactNode;
  actions?: ReactNode;
  focal?: boolean;
}) {
  return (
    <Box component="header" sx={{ display: "flex", flexDirection: "column", gap: 1.25, mb: 3 }}>
      <TrailRow>{trail}</TrailRow>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 2 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {kind ? (
            <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, mb: 0.5, fontSize: 12, fontWeight: 600, color: "text.secondary" }}>{kind}</Box>
          ) : null}
          <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
            {/* As tall as the name's first line, so the icon stays beside it when the name wraps. */}
            {icon ? <Box sx={{ display: "flex", alignItems: "center", flex: "none", height: "1.2em", fontSize: { xs: 24, sm: 28 } }}>{icon}</Box> : null}
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px", minWidth: 0 }}>
              <Box
                component="h1"
                sx={{ fontSize: { xs: 24, sm: 28 }, fontWeight: "bold", lineHeight: 1.2, letterSpacing: "-0.025em", overflowWrap: "anywhere" }}
              >
                {title}
              </Box>
              {marks ? <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0, maxWidth: "100%" }}>{marks}</Box> : null}
            </Box>
          </Box>
          {lede ? (
            <Box
              component="p"
              sx={
                focal
                  ? { maxWidth: 680, mt: 1.5, fontSize: { xs: 17, sm: 20 }, lineHeight: 1.5, letterSpacing: "-0.005em", color: "text.primary" }
                  : { maxWidth: 760, mt: 1, fontSize: { xs: 15, sm: 16 }, lineHeight: 1.5, color: "text.secondary" }
              }
            >
              {lede}
            </Box>
          ) : null}
        </Box>
        {actions ? <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>{actions}</Box> : null}
      </Box>
      {stats ? <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 1.5, mt: 1.25 }}>{stats}</Box> : null}
    </Box>
  );
}

/*
 * A doc's kind, as its icon before its name, opening what the kind means on
 * hover, focus or tap. `label` names the kind for a screen reader, such as
 * "Problem". An svg icon is drawn at the name's size; anything else, such as
 * a persona's avatar, at its own.
 */
export function KindMark({ term, label, children }: { term: TermRef; label: string; children: ReactNode }) {
  return (
    <DetailsPopover title={<TermDetails id={term} />}>
      <Box
        component="span"
        role="img"
        aria-label={label}
        tabIndex={0}
        sx={{
          display: "inline-flex",
          cursor: "help",
          color: "text.secondary",
          borderRadius: "4px",
          "& > svg": { width: 24, height: 24, fontSize: 24 },
          "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
        }}
      >
        {children}
      </Box>
    </DetailsPopover>
  );
}

/* A note beside a doc's name, saying which of its kind it is, such as "Product gap", or a persona's title and role. */
export function KindNote({ children }: { children: ReactNode }) {
  return (
    <Box component="span" sx={{ minWidth: 0, maxWidth: "100%", fontSize: 13, fontWeight: 600, color: "text.secondary" }}>
      {children}
    </Box>
  );
}

/* A figure in a header's strip: what it is, the figure, and a line saying more. With `href`, the whole tile links there. */
export function Stat({
  label,
  term,
  value,
  note,
  href,
  tone,
  wide = false,
}: {
  label: ReactNode;
  term?: TermRef;
  value: ReactNode;
  note?: ReactNode;
  href?: string;
  tone?: "warn" | "ok";
  /* Takes two columns, for a figure with more under it. */
  wide?: boolean;
}) {
  const body = (
    <>
      <Box component="span" sx={{ typography: "overline", color: "text.disabled" }}>
        {labelled(label, term)}
      </Box>
      <Box
        component="span"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          minHeight: 30,
          fontSize: 20,
          fontWeight: 700,
          letterSpacing: "-0.01em",
          color: tone === "warn" ? "warning.main" : tone === "ok" ? "success.main" : undefined,
          /*
           * Maturity, exposure and readiness as the figure, all laid out
           * alike: the ring, pie or risk's bars with its figure beside it,
           * then the band's name, in its color, at one calm size rather than
           * the tile's big number.
           */
          "& > :is(.explore-level, .stat-maturity, .exposure-named, .readiness)": {
            display: "inline-flex",
            alignItems: "center",
            gap: 1,
            fontSize: 15,
            fontWeight: 650,
            letterSpacing: 0,
            "& strong": { fontWeight: 650 },
          },
          /* A name as the figure, such as the gap that drags readiness most: smaller, and two lines at most. */
          "& > .stat-name": {
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            fontSize: 14.5,
            fontWeight: 650,
            lineHeight: 1.35,
            letterSpacing: 0,
          },
        }}
      >
        {value}
      </Box>
      {note ? (
        <Box component="span" sx={{ fontSize: 12.5, color: "text.secondary" }}>
          {note}
        </Box>
      ) : null}
    </>
  );
  const sx: SxProps<Theme> = {
    display: "flex",
    flexDirection: "column",
    gap: 0.5,
    minWidth: 0,
    gridColumn: wide ? { sm: "span 2" } : undefined,
    px: 2,
    py: 1.75,
    color: "inherit",
    textDecoration: "none",
    bgcolor: "background.paper",
    border: 1,
    borderColor: "divider",
    borderRadius: "10px",
  };
  return href ? (
    <Box component="a" href={href} sx={[sx, { "&:hover": { borderColor: "surface.borderStrong", boxShadow: 1 } }]}>
      {body}
    </Box>
  ) : (
    <Box sx={sx}>{body}</Box>
  );
}

/* How many a tab or section holds, in a small pill. */
export function Count({ n }: { n: number }) {
  return (
    <Box
      component="span"
      sx={{
        minWidth: 18,
        px: 0.75,
        py: "1px",
        fontSize: 11,
        fontWeight: 600,
        textAlign: "center",
        color: "text.secondary",
        bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 7%, transparent)`,
        borderRadius: 999,
      }}
    >
      {n}
    </Box>
  );
}

/* A tab. `term` is kept for callers, but tabs open no popovers: they choose what's shown. */
export type TabDef = { id: string; label: ReactNode; term?: TermRef; count?: number };

/*
 * Which tab is showing: the one the address names, if it's one of these, or
 * else the one the page lands on, `landing`, which is the first unless the
 * page says otherwise.
 */
export function currentTab(route: Route, tabs: TabDef[], landing: string = tabs[0].id): string {
  return tabs.some((t) => t.id === route.tab) ? route.tab! : landing;
}

/* A tab's address: the page's own, at that tab, leaving behind the search, order and page of the list it was showing, which belong to that list. */
function tabHref(tab: string | null): string {
  const params = new URLSearchParams(window.location.search);
  if (tab) params.set("tab", tab);
  else params.delete("tab");
  for (const key of ["q", "order", "page"]) params.delete(key);
  return withParams(params);
}

/*
 * A page's tabs, each a link that changes `&tab=` in the address, so a tab
 * can be linked to and back returns. The one the page lands on, `landing`,
 * has no `&tab=`, so its address is the page's own. They wrap onto a second
 * line on a narrow screen rather than scrolling, so no scrollbar ever shows.
 */
export function Tabs({ tabs, current, landing = tabs[0].id }: { tabs: TabDef[]; current: string; landing?: string }) {
  return (
    <Box component="nav" aria-label="Tabs" sx={{ display: "flex", flexWrap: "wrap", gap: "2px", mb: 3, borderBottom: 1, borderColor: "divider" }}>
      {tabs.map((t) => (
        <Box
          component="a"
          key={t.id}
          href={tabHref(t.id === landing ? null : t.id)}
          aria-current={t.id === current ? "page" : undefined}
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: "7px",
            pt: "9px",
            pb: 1.25,
            px: 1.5,
            mb: "-1px",
            fontSize: 13.5,
            fontWeight: 600,
            color: "text.secondary",
            whiteSpace: "nowrap",
            textDecoration: "none",
            borderBottom: 2,
            borderColor: "transparent",
            "&:hover": { color: "text.primary" },
            "&[aria-current=page]": { color: "primary.main", borderColor: "primary.main" },
          }}
        >
          {/* Tabs choose what's shown, so nothing in them opens a popover. */}
          <NoPopovers>{t.label}</NoPopovers>
          {t.count !== undefined ? <Count n={t.count} /> : null}
        </Box>
      ))}
    </Box>
  );
}

/* A titled part of a page, with how many it holds, a note under the title, and anything at its right, such as a "See all" link. */
export function Section({
  title,
  term,
  count,
  note,
  aside,
  id,
  children,
}: {
  title: ReactNode;
  term?: TermRef;
  count?: number;
  note?: ReactNode;
  aside?: ReactNode;
  id?: string;
  children: ReactNode;
}) {
  return (
    <Box component="section" id={id} sx={{ mb: 4 }}>
      <Box component="header" sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
        <Box
          component="h2"
          sx={{
            flex: "none",
            fontSize: 16,
            fontWeight: "bold",
            letterSpacing: "-0.01em",
            "& a": { color: "inherit", textDecoration: "none", "&:hover": { color: "primary.main" } },
          }}
        >
          {labelled(title, term)}
        </Box>
        {count !== undefined ? <Count n={count} /> : null}
        {aside ? (
          <Box
            component="span"
            sx={{
              ml: "auto",
              minWidth: 0,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              fontSize: 13,
              "& a": { color: "primary.main", textDecoration: "none" },
            }}
          >
            {aside}
          </Box>
        ) : null}
      </Box>
      {note ? (
        <Box component="p" sx={{ mt: -0.75, mb: 1.5, fontSize: 13, color: "text.secondary" }}>
          {note}
        </Box>
      ) : null}
      {children}
    </Box>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <Box component="p" sx={{ py: 3, color: "text.disabled" }}>
      {children}
    </Box>
  );
}

/* What a view that isn't built yet shows. */
export function NotBuilt({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View title={title}>
      <PageHeader title={title} lede={children ?? "Not built yet."} />
    </View>
  );
}
