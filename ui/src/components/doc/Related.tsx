import { Fragment, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { ConceptIcon } from "../Concepts";
import { AreaIcon, EntryIcon, NAMES, ProblemIcon, TECHNICAL_NAMES } from "../names";
import { PersonaAvatar } from "../Personas";
import { InitiativeIcon } from "../shell/Scope";
import { CapabilityStability } from "../CapabilityLabel";
import { TrailRow } from "../shell/layout";
import { Term } from "../term/Term";
import type { TermRef } from "../../guide";
import { docHref } from "../../routes";
import { DocMap, type DocMapAt } from "../../pages/map/components/DocMap";
import {
  find,
  type Area,
  type Capability,
  type Concept,
  type DocqetState,
  type Entry,
  type Feature,
  type Persona,
  type Problem,
  type Rule,
  type TechnicalDoc,
} from "../../state";

/*
 * Every doc page, laid out: its trail across the top; under it, its
 * `header`, its name and what it is, and its tabs; and beside them, always
 * in sight, its `figures`, at most three cards, the first level with its
 * name, and what the doc is related to, each a link to its page. Where it
 * sits in the hierarchy is the trail, so the rail holds what it's related
 * to across it. Every page lists its groups in the side nav's order, so
 * where a group sits says which space it's in:
 *
 * 1. Why: personas and problems.
 * 2. What: areas, features, capabilities, concepts and entries.
 * 3. How: mechanisms, components, and what a component is or holds.
 * 4. Work: initiatives.
 * 5. Risks: gaps, open decisions and tradeoffs that bear on it.
 *
 * A group with nothing in it isn't shown. The rail is as tall as the tabs
 * at least, so a short one doesn't leave a stub, and a long one stops at
 * the bottom of the window and scrolls inside, rather than making the page
 * scroll. Taller tabs still make it taller. Below md the figures come in a
 * row under the header, and the rail after the tabs, as tall as it needs.
 *
 * The rail opens a map of the doc, `here`, with what it's related to around
 * it (see DocMap).
 */
export function DocBody({
  here,
  trail,
  header,
  figures,
  related,
  children,
}: {
  here: DocMapAt;
  trail?: ReactNode;
  header: ReactNode;
  /* At most three figure cards, each a Stat. */
  figures?: ReactNode;
  related: ReactNode;
  children: ReactNode;
}) {
  const rail = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const least = useRailMin(rail, content);
  const [mapped, setMapped] = useState(false);
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 300px" },
        /*
         * The tabs' row is the one that grows: when the rail is taller than
         * the header and the tab beside it, the extra goes under the tab,
         * never into the header's row, so the tabs sit the same gap under the
         * description whichever tab is open.
         */
        gridTemplateRows: { md: "auto auto 1fr" },
        columnGap: 3,
        alignItems: "start",
      }}
    >
      {trail ? (
        <Box sx={{ gridColumn: "1 / -1", mb: 1.25 }}>
          <TrailRow>{trail}</TrailRow>
        </Box>
      ) : null}
      <Box sx={{ minWidth: 0, gridColumn: { md: 1 }, gridRow: { md: 2 } }}>{header}</Box>
      {figures ? (
        <Box sx={{ display: { xs: "grid", md: "none" }, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 1.5, mt: -1, mb: 3 }}>{figures}</Box>
      ) : null}
      <Box sx={{ minWidth: 0, gridColumn: { md: 1 }, gridRow: { md: 3 } }}>{children}</Box>
      {/* One column spanning the header's row and the tabs', so cards taller than the header don't push the tabs down. */}
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 1.25,
          minWidth: 0,
          gridColumn: { md: 2 },
          gridRow: { md: "2 / span 2" },
          alignSelf: { md: "stretch" },
        }}
      >
        {figures ? <Box sx={{ display: { xs: "none", md: "flex" }, flexDirection: "column", gap: 1.25, mb: 0.75 }}>{figures}</Box> : null}
        <Box
          ref={rail}
          component="aside"
          aria-label="Related"
          /* It fills what's left of the column, as tall as the tabs; it's never shorter than its content, unless that would run past the bottom of the window, where it scrolls inside. */
          sx={[railSx, { mt: { xs: 2, md: 0 }, flex: { md: "1 1 0" }, minHeight: { md: "var(--rail-min)" }, overflowY: { md: "auto" } }]}
          style={least ? ({ "--rail-min": `${least}px` } as CSSProperties) : undefined}
        >
          <Box ref={content} sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
              <Box component="h2" sx={{ fontSize: 14, fontWeight: 700 }}>
                Related
              </Box>
              <Tooltip title="See it at the center of what it's related to">
                <Button
                  size="small"
                  onClick={() => setMapped(true)}
                  startIcon={<HubOutlinedIcon sx={{ fontSize: "15px !important" }} />}
                  sx={{ minWidth: 0, my: -0.5, mr: -0.75, px: 0.75, fontSize: 12.5, fontWeight: 600 }}
                >
                  Map
                </Button>
              </Tooltip>
            </Box>
            {related}
          </Box>
        </Box>
      </Box>
      <DocMap at={here} open={mapped} onClose={() => setMapped(false)} />
    </Box>
  );
}

/*
 * How tall the rail must be at least: as tall as what's in it, but never
 * past the bottom of the view's scrolling area, less the padding under the
 * page. Measured again whenever the view, the page or what's in the rail
 * changes size, such as a header that wraps or a group that opens.
 */
function useRailMin(rail: RefObject<HTMLElement | null>, content: RefObject<HTMLElement | null>): number | undefined {
  const [least, setLeast] = useState<number>();
  useLayoutEffect(() => {
    const el = rail.current;
    const inner = content.current;
    const view = el?.closest<HTMLElement>("[data-view]");
    const page = view?.firstElementChild;
    if (!el || !inner || !view || !page) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop;
      const under = parseFloat(getComputedStyle(page).paddingBottom) || 0;
      const box = getComputedStyle(el);
      const frame = ["paddingTop", "paddingBottom", "borderTopWidth", "borderBottomWidth"].reduce(
        (n, k) => n + (parseFloat(box[k as keyof CSSStyleDeclaration] as string) || 0),
        0,
      );
      const room = Math.max(160, Math.floor(view.clientHeight - top - under));
      setLeast(Math.min(Math.ceil(inner.offsetHeight + frame), room));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(view);
    observer.observe(page);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [rail, content]);
  return least;
}

/* One thing in the rail: a link to its page, with its icon, and anything after its name, such as a capability's level. */
/*
 * One related doc in the rail. `note`, shown with its name on hover, says
 * more about the relation, such as how a feature solves a problem. `under`
 * is what follows from it, in a quiet line or two beneath it, such as the
 * outcome a rule a gap affects leaves unmet; it may hold links of its own.
 */
export type RelatedItem = { key: string; href: string; icon: ReactNode; name: string; note?: string; after?: ReactNode; under?: ReactNode };

/* How many of a relation the rail lists before "+N more". */
export const RELATED_MAX = 5;

/*
 * One kind of relation in the rail: its name, how many, and each as a link,
 * folding open and shut from its heading. A relation with none isn't shown.
 * Past `RELATED_MAX`, the rest are "+N more", linking to `all`, the tab or
 * list that holds every one, or else opening them here. `children` is for
 * what isn't a list of links. The rail holds names, each with at most a mark
 * after it, never a figure: a list whose rows need one belongs on a tab.
 *
 * `through` marks a relation worked out through other docs, such as an
 * area's personas, gathered from its capabilities, rather than one that
 * this doc or the other declares. Such a group starts folded once it's
 * longer than `RELATED_MAX`, since it's the weakest and usually the
 * longest; every other group starts open. Nothing remembers a fold: each
 * page starts from this.
 */
export function RelatedGroup({
  label,
  term,
  items,
  all,
  through = false,
  children,
}: {
  label: string;
  term?: TermRef;
  items?: RelatedItem[];
  all?: string;
  through?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  const count = items?.length ?? 0;
  const [folded, setFolded] = useState(through && count > RELATED_MAX);
  const [open, setOpen] = useState(false);
  if (!count && !children) return null;
  const more = count - RELATED_MAX;
  const shown = more > 0 && !open ? items!.slice(0, RELATED_MAX) : items;
  return (
    <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      <Box component="h3" sx={{ m: 0, mb: folded ? 0 : 0.25 }}>
        <Box component="button" type="button" aria-expanded={!folded} aria-controls={id} onClick={() => setFolded(!folded)} sx={foldSx}>
          <ExpandMoreRoundedIcon sx={{ fontSize: 16, transition: "transform 150ms", transform: folded ? "rotate(-90deg)" : "none" }} />
          {term ? (
            <Term id={term} focusable={false} hoverOnly>
              {label}
            </Term>
          ) : (
            label
          )}
          {count ? <Box component="span">{count}</Box> : null}
        </Box>
      </Box>
      {folded ? null : (
        <Box id={id} sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <RelatedRows shown={shown} />
          {more > 0 && !open ? (
            all ? (
              <Box component="a" href={all} sx={moreSx}>
                +{more} more
              </Box>
            ) : (
              <Box component="button" type="button" onClick={() => setOpen(true)} sx={moreSx}>
                +{more} more
              </Box>
            )
          ) : null}
          {children}
        </Box>
      )}
    </Box>
  );
}

/* A group's rows, each a link to its page, with what follows from it under it, if anything does. */
export function RelatedRows({ shown }: { shown?: RelatedItem[] }) {
  return (
    <>
      {shown?.map((item) => (
        <Fragment key={item.key}>
          <Box component="a" href={item.href} sx={rowSx}>
            <Box component="span" sx={{ display: "inline-flex", flex: "none", "& svg": { fontSize: "15px !important" } }}>
              {item.icon}
            </Box>
            <Tooltip title={item.note ? <RelatedNote name={item.name} note={item.note} /> : item.name} enterDelay={600} placement="left">
              <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {item.name}
              </Box>
            </Tooltip>
            {item.after}
          </Box>
          {item.under}
        </Fragment>
      ))}
    </>
  );
}

function RelatedNote({ name, note }: { name: string; note: string }) {
  return (
    <>
      <Box component="strong" sx={{ display: "block" }}>
        {name}
      </Box>
      {note}
    </>
  );
}

/* ——— Each kind as the rail lists it ——— */

export const relatedPersonas = (personas: Persona[]): RelatedItem[] =>
  personas.map((p) => ({ key: p.id, href: docHref("persona", p.id), icon: <PersonaAvatar persona={p} size={18} />, name: p.name }));

export const relatedProblems = (problems: Problem[]): RelatedItem[] =>
  problems.map((p) => ({ key: p.id, href: docHref("problem", p.id), icon: <ProblemIcon size={15} />, name: p.name }));

/* The problems a feature solves, each with how it says it does, those showing only. */
export const relatedClaims = (state: DocqetState, feature: Feature): RelatedItem[] =>
  feature.solves.flatMap((c) => {
    const p = find(state.problems, c.problem);
    return p ? [{ ...relatedProblems([p])[0], note: c.how ?? undefined }] : [];
  });

export const relatedAreas = (areas: Area[]): RelatedItem[] =>
  areas.map((a) => ({ key: a.id, href: docHref("area", a.id), icon: <AreaIcon size={15} />, name: a.name }));

export const relatedFeatures = (features: Feature[]): RelatedItem[] =>
  features.map((f) => ({ key: f.id, href: docHref("feature", f.id), icon: NAMES.feature.icon, name: f.name }));

export const relatedConcepts = (concepts: Concept[]): RelatedItem[] =>
  concepts.map((c) => ({ key: c.id, href: docHref("concept", c.id), icon: <ConceptIcon size={15} />, name: c.name }));

/* Entries, each with its kind on hover, since two of different kinds can share a name. */
export const relatedEntries = (state: DocqetState, entries: Entry[]): RelatedItem[] =>
  entries.map((e) => ({
    key: e.id,
    href: docHref("entry", e.id),
    icon: <EntryIcon size={15} />,
    name: e.name,
    note: e.is ? find(state.concepts, e.is)?.name : undefined,
  }));

export const relatedCapabilities = (capabilities: Capability[]): RelatedItem[] =>
  capabilities.map((c) => ({
    key: c.id,
    href: docHref("capability", c.id),
    icon: NAMES.capability.icon,
    name: c.name,
    after: <CapabilityStability level={c.stability} name={c.name} focusable={false} />,
  }));

export const relatedRules = (rules: Rule[]): RelatedItem[] =>
  rules.map((r) => ({ key: r.id, href: docHref("rule", r.id), icon: <RuleRoundedIcon sx={{ color: "text.secondary" }} />, name: r.name }));

export const relatedTechnical = (docs: TechnicalDoc[]): RelatedItem[] =>
  docs.map((t) => ({ key: `${t.kind}:${t.id}`, href: docHref(t.kind, t.id), icon: TECHNICAL_NAMES[t.kind].icon, name: t.name }));

export const relatedInitiatives = (state: DocqetState, ids: string[]): RelatedItem[] =>
  ids.flatMap((id) => {
    const i = find(state.initiatives, id);
    return i ? [{ key: i.id, href: docHref("initiative", i.id), icon: <InitiativeIcon size={15} />, name: i.name }] : [];
  });

/* The areas some features are in, each once, in the order the product lists them. */
export const areasOfFeatures = (state: DocqetState, features: Feature[]): Area[] => {
  const ids = new Set(features.flatMap((f) => (f.area ? [f.area] : [])));
  return state.areas.filter((a) => ids.has(a.id));
};

/* The features some capabilities are in, each once, in the order the product lists them. */
export const featuresOfCapabilities = (state: DocqetState, capabilities: Capability[]): Feature[] => {
  const ids = new Set(capabilities.flatMap((c) => (c.feature ? [c.feature] : [])));
  return state.features.filter((f) => ids.has(f.id));
};

/* The problems some capabilities solve, the personas they serve, and the personas who use them, each once, in the order the product lists them. */
export const problemsOfCapabilities = (state: DocqetState, capabilities: Capability[]): Problem[] => {
  const ids = new Set(capabilities.flatMap((c) => c.solves));
  return state.problems.filter((p) => ids.has(p.id));
};
export const personasOfCapabilities = (state: DocqetState, capabilities: Capability[]): Persona[] => {
  const ids = new Set(capabilities.flatMap((c) => c.personas));
  return state.personas.filter((p) => ids.has(p.id));
};
export const usersOfCapabilities = (state: DocqetState, capabilities: Capability[]): Persona[] => {
  const ids = new Set(capabilities.flatMap((c) => c.usedBy));
  return state.personas.filter((p) => ids.has(p.id));
};

const railSx: SystemStyleObject<Theme> = {
  px: 2,
  py: 1.75,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "12px",
};

const rowSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 1,
  py: "5px",
  px: 0.75,
  mx: -0.75,
  fontSize: 13.5,
  color: "inherit",
  textDecoration: "none",
  borderRadius: "6px",
  "&:hover": { color: "primary.main", bgcolor: "surface.accentSoft" },
};

/* A group's heading, the button that folds it: small capitals, as the rail's headings are. */
const foldSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 0.75,
  width: "100%",
  p: 0,
  ml: "-2px",
  typography: "overline",
  color: "text.disabled",
  bgcolor: "transparent",
  border: 0,
  cursor: "pointer",
  textAlign: "left",
  "&:hover": { color: "text.secondary" },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2, borderRadius: "4px" },
};

const moreSx: SystemStyleObject<Theme> = {
  alignSelf: "flex-start",
  p: 0,
  mt: 0.25,
  font: "inherit",
  fontSize: 12.5,
  fontWeight: 600,
  color: "primary.main",
  bgcolor: "transparent",
  border: 0,
  cursor: "pointer",
  textDecoration: "none",
  "&:hover": { textDecoration: "underline" },
};
