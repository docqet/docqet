import { useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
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
 * Every doc page's body below its header: the tabs, and beside them, always
 * in sight, what the doc is related to, each a link to its page. Where it
 * sits in the hierarchy is the header's trail, so the rail holds what it's
 * related to across it. Every page lists its groups in the side nav's order,
 * so where a group sits says which space it's in:
 *
 * 1. Why: personas, problems and constraints.
 * 2. What: areas, features, capabilities and the words it uses.
 * 3. How: mechanisms, components, and what a component is or holds.
 * 4. Work: initiatives.
 * 5. Open: gaps, open decisions and tradeoffs that bear on it.
 *
 * A group with nothing in it isn't shown. Below md the rail comes after the
 * tabs instead.
 */
export function DocBody({ related, children }: { related: ReactNode; children: ReactNode }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 260px" },
        columnGap: 3,
        alignItems: "start",
      }}
    >
      <Box sx={{ minWidth: 0 }}>{children}</Box>
      <Box component="aside" aria-label="Related" sx={[railSx, { position: { md: "sticky" }, top: { md: 16 }, mt: { xs: 2, md: 0 } }]}>
        <Box component="h2" sx={{ fontSize: 14, fontWeight: 700 }}>
          Related
        </Box>
        {related}
      </Box>
    </Box>
  );
}

/* One thing in the rail: a link to its page, with its icon, and anything after its name, such as a capability's level. */
export type RelatedItem = { key: string; href: string; icon: ReactNode; name: string; after?: ReactNode };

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
    <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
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
          <Tooltip title={item.name} enterDelay={600} placement="left">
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
