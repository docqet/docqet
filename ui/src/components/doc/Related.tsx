import type { ReactNode } from "react";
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
 * related to across it: who it serves, what it solves, what it's built on,
 * the words it uses, the initiatives it's in, and so on. Below md the rail
 * comes after the tabs instead.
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

/*
 * One kind of relation in the rail: its name, how many, and each as a link,
 * or `empty` when there are none. Without `empty`, a relation with none
 * isn't shown at all. `children` is for what isn't a list of links, such as
 * a doc's concepts as chips.
 */
export function RelatedGroup({
  label,
  term,
  items,
  empty,
  children,
}: {
  label: string;
  term?: TermId;
  items?: RelatedItem[];
  empty?: string;
  children?: ReactNode;
}) {
  const count = items?.length ?? 0;
  if (!count && !children && !empty) return null;
  return (
    <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      <Box component="h3" sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 0.25, typography: "overline", color: "text.disabled" }}>
        {term ? <Term id={term}>{label}</Term> : label}
        {count ? <Box component="span">{count}</Box> : null}
      </Box>
      {items?.map((item) => (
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
      {children}
      {!count && !children ? (
        <Box component="span" sx={{ fontSize: 13, color: "text.disabled" }}>
          {empty}
        </Box>
      ) : null}
    </Box>
  );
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
