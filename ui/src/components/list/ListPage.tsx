import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { PageHeader, Stat, View } from "../shell/layout";
import { SECTION_ICONS } from "../shell/sectionIcons";
import { routeOf, sectionOf } from "../../routes";
import type { TermRef } from "../../guide";

/*
 * Every list page's top, the same way: its title, after its section's icon
 * as the side nav shows it, a sentence saying what it
 * answers and in what order, and three cards, each with the same job on
 * every page. The first says how the whole set stands, as a spread whose
 * parts each open that filter; the second names the one to look at first;
 * the third counts what needs attention, opening its filter. Under them,
 * any tabs, then the listing.
 */
export function ListPage({
  title,
  kind,
  lede,
  marks,
  actions,
  cards,
  children,
}: {
  title: string;
  /* The small label over the title, where the page says what it's for, such as which doc's steps it shows. */
  kind?: ReactNode;
  lede: ReactNode;
  /* What sits beside the title, such as how stable the page itself is. */
  marks?: ReactNode;
  /* What can be done here, at the title's right. */
  actions?: ReactNode;
  cards: [ReactNode, ReactNode, ReactNode];
  children: ReactNode;
}) {
  return (
    <View title={title} wide>
      <PageHeader
        kind={kind}
        title={
          /* The section's icon, as the side nav shows it, so the heading says at a glance which page this is: in its kind's color, or violet. */
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1.25 }}>
            <Box
              component="span"
              aria-hidden
              sx={{
                display: "inline-flex",
                flex: "none",
                color: "primary.main",
                "& svg": { fontSize: 26, width: 26, height: 26 },
              }}
            >
              {SECTION_ICONS[sectionOf(routeOf(window.location.pathname, window.location.search))]}
            </Box>
            {title}
          </Box>
        }
        lede={lede}
        marks={marks}
        actions={actions}
        stats={
          <>
            {cards[0]}
            {cards[1]}
            {cards[2]}
          </>
        }
      />
      {children}
    </View>
  );
}

/* One part of a spread: what it is, how many, its color, and the filter it opens. */
export type SpreadPart = { key: string; name: string; n: number; color: string | ((t: Theme) => string); href?: string; mark?: ReactNode };

/*
 * The first card: how many there are, then a bar of how they spread across
 * their standing, such as readiness or risk, and each part with how many,
 * in its color, opening that filter. Parts with none aren't shown.
 */
export function SpreadStat({ label, term, value, parts, none }: { label: ReactNode; term?: TermRef; value: number; parts: SpreadPart[]; none: string }) {
  const some = parts.filter((p) => p.n);
  const linkSx: SystemStyleObject<Theme> = {
    display: "inline-flex",
    alignItems: "center",
    gap: 0.75,
    fontSize: 12.5,
    color: "text.secondary",
    textDecoration: "none",
    "&:hover": { color: "text.primary" },
    "& strong": { fontWeight: 700 },
  };
  return (
    <Stat
      label={label}
      term={term}
      value={value || "None"}
      note={
        !value || !some.length ? (
          none
        ) : (
          <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 0.5 }}>
            <Box component="span" aria-hidden sx={{ display: "flex", gap: "2px", height: 8 }}>
              {some.map((p) => (
                <Box key={p.key} component="span" sx={{ flexGrow: p.n, minWidth: 4, borderRadius: "2px", bgcolor: p.color }} />
              ))}
            </Box>
            <Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: "4px 14px" }}>
              {some.map((p) => {
                const body = (
                  <>
                    {p.mark ?? <Box component="span" sx={{ width: 8, height: 8, borderRadius: "2px", bgcolor: p.color }} />}
                    <strong>{p.n}</strong> {p.name}
                  </>
                );
                return p.href ? (
                  <Box component="a" key={p.key} href={p.href} sx={linkSx}>
                    {body}
                  </Box>
                ) : (
                  <Box component="span" key={p.key} sx={linkSx}>
                    {body}
                  </Box>
                );
              })}
            </Box>
          </Box>
        )
      }
    />
  );
}

/* The second card: the one to look at first, by name, with a line saying why, opening its page; or, with none, that there's nothing to, lit as fine unless `quiet`. */
export function FirstStat({
  label,
  term,
  name,
  note,
  href,
  none,
  quiet = false,
}: {
  label: string;
  term?: TermRef;
  name: ReactNode | null;
  note?: ReactNode;
  href?: string;
  none: { value: string; note: string };
  quiet?: boolean;
}) {
  if (name === null) return <Stat label={label} term={term} value={none.value} tone={quiet ? undefined : "ok"} note={none.note} />;
  return <Stat label={label} term={term} value={<span className="stat-name">{name}</span>} note={note} href={href} />;
}

/* The third card: how many need attention, opening the filter that shows them; with none, "None", lit as fine. */
export function CountStat({ label, term, n, note, none, href }: { label: string; term?: TermRef; n: number; note: ReactNode; none: string; href: string }) {
  if (!n) return <Stat label={label} term={term} value="None" tone="ok" note={none} />;
  return <Stat label={label} term={term} value={n} note={note} href={href} />;
}
