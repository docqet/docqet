import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { AreaIcon, ConstraintIcon, NAMES, ProblemIcon, TECHNICAL_NAMES } from "../names";
import { PersonaAvatar, personaNameAndRole } from "../Personas";
import { InitiativeIcon } from "../shell/Scope";
import { CapabilityStability } from "../CapabilityLabel";
import { Term } from "../term/Term";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import type { TermId } from "../term/terms";
import { docHref } from "../../routes";
import { DocMap, type MapHere } from "./DocMap";
import {
  find,
  type Area,
  type Capability,
  type Constraint,
  type DocqetState,
  type Feature,
  type Persona,
  type Problem,
  type Rule,
  type TechnicalDoc,
} from "../../state";

/*
 * Every doc page below its trail, in two columns. On the left, `header`, the
 * doc's kind, name and what it is, then the tabs, so what it says reads on
 * into its About. On the right, its figures, `figures`, then what the doc is
 * related to, each a link to its page. Where it sits in the hierarchy is the
 * header's trail, so the rail holds what it's related to across it. Every
 * page lists its groups in the side nav's order, so where a group sits says
 * which space it's in:
 *
 * 1. Why: personas, problems and constraints.
 * 2. What: areas, features, capabilities and the words it uses.
 * 3. How: mechanisms, components, and what a component is or holds.
 * 4. Work: initiatives.
 * 5. Risks: gaps, open decisions and tradeoffs that bear on it.
 *
 * A group with nothing in it isn't shown. The rail reaches at least as far
 * down as the tabs, so a short one doesn't leave a stub, and a long one stops
 * at the bottom of the window and scrolls inside, rather than making the page
 * scroll. Taller tabs still make it taller. Below md it's one column: the
 * header, the figures, the tabs, then the rail, as tall as it needs.
 *
 * The rail opens the same groups as a map of the doc, `here`, at its center
 * (see DocMap).
 */
export function DocBody({
  here,
  header,
  figures,
  related,
  children,
}: {
  here: MapHere;
  header: ReactNode;
  figures?: ReactNode;
  related: ReactNode;
  children: ReactNode;
}) {
  const rail = useRef<HTMLElement>(null);
  const tallest = useRailMax(rail);
  const [mapped, setMapped] = useState(false);
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 260px" },
        /* The side spans both rows, and the second is flexible, so the header's row is only as tall as the header, however tall the figures. */
        gridTemplateRows: { md: "auto 1fr" },
        gridTemplateAreas: { xs: '"header" "figures" "main" "rail"', md: '"header side" "main side"' },
        columnGap: 3,
        alignItems: "start",
      }}
    >
      <Box sx={{ gridArea: "header", minWidth: 0 }}>{header}</Box>
      <Box sx={{ gridArea: "main", minWidth: 0 }}>{children}</Box>
      {/* Below md the side's two parts take their own places in the column. */}
      <Box
        sx={{
          display: { xs: "contents", md: "grid" },
          gridArea: { md: "side" },
          gridTemplateRows: { md: figures ? "auto 1fr" : "1fr" },
          rowGap: 1.5,
          alignSelf: "stretch",
          minWidth: 0,
        }}
      >
        {figures ? (
          <Box sx={{ gridArea: { xs: "figures", md: "auto" }, display: "flex", flexDirection: "column", gap: 1.5, mb: { xs: 3, md: 0 } }}>{figures}</Box>
        ) : null}
        <Box
          ref={rail}
          component="aside"
          aria-label="Related"
          /* min-height wins over max-height, so tabs taller than the window still stretch the rail. A grid item's percentage resolves against its row once the row is sized. */
          sx={[
            railSx,
            {
              gridArea: { xs: "rail", md: "auto" },
              mt: { xs: 2, md: 0 },
              minHeight: { md: "100%" },
              maxHeight: { md: "var(--rail-max)" },
              overflowY: { md: "auto" },
            },
          ]}
          style={tallest ? ({ "--rail-max": `${tallest}px` } as CSSProperties) : undefined}
        >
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
      <DocMap here={here} related={related} open={mapped} onClose={() => setMapped(false)} />
    </Box>
  );
}

/*
 * How tall the rail can be without making its view scroll: from its top to
 * the bottom of the view's scrolling area, less the padding under the page.
 * Measured again whenever the view or what's in it changes size, such as a
 * header that wraps.
 */
function useRailMax(rail: RefObject<HTMLElement | null>): number | undefined {
  const [tallest, setTallest] = useState<number>();
  useLayoutEffect(() => {
    const el = rail.current;
    const view = el?.closest<HTMLElement>("[data-view]");
    const page = view?.firstElementChild;
    if (!el || !view || !page) return;
    const measure = () => {
      const top = el.getBoundingClientRect().top - view.getBoundingClientRect().top + view.scrollTop;
      const under = parseFloat(getComputedStyle(page).paddingBottom) || 0;
      setTallest(Math.max(160, Math.floor(view.clientHeight - top - under)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(view);
    observer.observe(page);
    return () => observer.disconnect();
  }, [rail]);
  return tallest;
}

/* One thing in the rail: a link to its page, with its icon, and anything after its name, such as a capability's level. */
/* One related doc in the rail. `note`, shown with its name on hover, says more about the relation, such as how a feature solves a problem. */
export type RelatedItem = { key: string; href: string; icon: ReactNode; name: string; note?: string; after?: ReactNode };

/* How many of a relation the rail lists before "+N more". */
export const RELATED_MAX = 5;

/*
 * One kind of relation in the rail: its name, how many, and each as a link.
 * A relation with none isn't shown. Past `RELATED_MAX`, the rest are "+N
 * more", linking to `all`, the tab or list that holds every one, or else
 * opening them here. `summary` sums them up under the name, such as "all
 * Prototype". `children` is for what isn't a list of links.
 */
export function RelatedGroup({
  label,
  term,
  items,
  all,
  summary,
  children,
}: {
  label: string;
  term?: TermId;
  items?: RelatedItem[];
  all?: string;
  summary?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const count = items?.length ?? 0;
  if (!count && !children) return null;
  const more = count - RELATED_MAX;
  const shown = more > 0 && !open ? items!.slice(0, RELATED_MAX) : items;
  return (
    <Box component="section" data-related={label} sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      <Box component="h3" sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 0.25, typography: "overline", color: "text.disabled" }}>
        {term ? <Term id={term}>{label}</Term> : label}
        {count ? <Box component="span">{count}</Box> : null}
      </Box>
      {summary ? (
        <Box component="p" sx={{ mt: -0.5, mb: 0.25, fontSize: 12, color: "text.secondary" }}>
          {summary}
        </Box>
      ) : null}
      {shown?.map((item) => (
        <Box key={item.key} component="a" href={item.href} sx={rowSx}>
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
      ))}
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

/* How some capabilities' levels sum up in a rail group, such as "all Prototype" or "10 Prototype · 2 Alpha · 1 not started". */
export function levelSummary(capabilities: Capability[]): string | undefined {
  if (capabilities.length < 2) return undefined;
  const counts = [
    ...STABILITY_LEVEL_IDS.map((id) => ({ n: capabilities.filter((c) => c.stability === id).length, name: STABILITY[id].name })),
    { n: capabilities.filter((c) => !c.stability).length, name: "not started" },
  ].filter((c) => c.n);
  return counts.length === 1 ? `All ${counts[0].name}` : counts.map((c) => `${c.n} ${c.name}`).join(" · ");
}

/* ——— Each kind as the rail lists it ——— */

export const relatedPersonas = (personas: Persona[]): RelatedItem[] =>
  personas.map((p) => ({ key: p.id, href: docHref("persona", p.id), icon: <PersonaAvatar persona={p} size={18} />, name: personaNameAndRole(p).name }));

export const relatedProblems = (problems: Problem[]): RelatedItem[] =>
  problems.map((p) => ({ key: p.id, href: docHref("problem", p.id), icon: <ProblemIcon size={15} />, name: p.name }));

/* The problems a feature solves, each with how it says it does, those showing only. */
export const relatedClaims = (state: DocqetState, feature: Feature): RelatedItem[] =>
  feature.solves.flatMap((c) => {
    const p = find(state.problems, c.problem);
    return p ? [{ ...relatedProblems([p])[0], note: c.how ?? undefined }] : [];
  });

/* The features that solve a problem, each with how it says it does, those showing only. */
export const relatedSolutions = (state: DocqetState, problem: Problem): RelatedItem[] =>
  problem.features.flatMap((s) => {
    const f = find(state.features, s.feature);
    return f ? [{ ...relatedFeatures([f])[0], note: s.how ?? undefined }] : [];
  });

export const relatedConstraints = (constraints: Constraint[]): RelatedItem[] =>
  constraints.map((c) => ({ key: c.id, href: docHref("constraint", c.id), icon: <ConstraintIcon size={15} />, name: c.name }));

export const relatedAreas = (areas: Area[]): RelatedItem[] =>
  areas.map((a) => ({ key: a.id, href: docHref("area", a.id), icon: <AreaIcon size={15} />, name: a.name }));

export const relatedFeatures = (features: Feature[]): RelatedItem[] =>
  features.map((f) => ({ key: f.id, href: docHref("feature", f.id), icon: NAMES.feature.icon, name: f.name }));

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

/* The problems some capabilities solve, and the personas they serve, each once, in the order the product lists them. */
export const problemsOfCapabilities = (state: DocqetState, capabilities: Capability[]): Problem[] => {
  const ids = new Set(capabilities.flatMap((c) => c.solves));
  return state.problems.filter((p) => ids.has(p.id));
};
export const personasOfCapabilities = (state: DocqetState, capabilities: Capability[]): Persona[] => {
  const ids = new Set(capabilities.flatMap((c) => c.personas));
  return state.personas.filter((p) => ids.has(p.id));
};

const railSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  gap: 2,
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
