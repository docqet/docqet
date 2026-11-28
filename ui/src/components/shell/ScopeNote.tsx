// docqet:implements capability:feature-scope
// docqet:implements capability:persona-scope
import FilterCenterFocusRoundedIcon from "@mui/icons-material/FilterCenterFocusRounded";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { routeOf, withParam } from "../../routes";
import { SCOPE_PARAM, isScoped, scopeOf, scopeRelation, scopedOf, type ScopeKind } from "../../scope";

const NAMES: Record<ScopeKind | "initiative", { one: string; many: string }> = {
  initiative: { one: "initiative", many: "initiatives" },
  area: { one: "area", many: "areas" },
  feature: { one: "feature", many: "features" },
  persona: { one: "persona", many: "personas" },
};

/*
 * What a page says about the scope, under its header, when it does anything
 * but narrow as every page does: a page listing the kind the scope is
 * narrowed by lists only those chosen, and says how to see them all again;
 * a page the scope doesn't apply to says so. A page that narrows says
 * nothing, since the chips in the header already say what's in scope.
 */
export function ScopeNote() {
  const search = window.location.search;
  const scope = scopeOf(search);
  if (!isScoped(scope)) return null;
  const relation = scopeRelation(routeOf(search));
  if (relation.kind === "unscoped") {
    return (
      <Box component="p" sx={noteSx}>
        <FilterCenterFocusRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
        The scope doesn&rsquo;t apply here: this page is the same whatever&rsquo;s in it.
      </Box>
    );
  }
  if (relation.kind !== "self") return null;
  const n =
    relation.of === "initiative"
      ? scope.initiative && scope.initiative !== "any" && scope.initiative !== "none"
        ? 1
        : 0
      : scopedOf(scope, relation.of).length;
  if (!n) return null;
  const names = NAMES[relation.of];
  return (
    <Box component="p" sx={noteSx}>
      <FilterCenterFocusRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
      <span>
        Only the {n === 1 ? names.one : `${n} ${names.many}`} in scope {n === 1 ? "shows" : "show"} here.{" "}
        <a href={withParam(SCOPE_PARAM[relation.of], null)}>Show every {names.one}</a>
      </span>
    </Box>
  );
}

/*
 * On an area's, feature's, persona's or initiative's page: a button to see
 * everything through it, keeping the rest of the scope, or, when it's what
 * the scope is already narrowed to, to take it out again.
 */
export function ScopeTo({ kind, id }: { kind: ScopeKind | "initiative"; id: string }) {
  const scope = scopeOf(window.location.search);
  const param = SCOPE_PARAM[kind];
  const now = kind === "initiative" ? (scope.initiative ? [scope.initiative] : []) : scopedOf(scope, kind);
  const only = now.length === 1 && now[0] === id;
  const label = only ? "In scope" : `Scope to this ${NAMES[kind].one}`;
  const href = withParam(param, only ? null : id);
  return (
    <Box
      component="a"
      href={href}
      title={only ? `Everything is seen through this ${NAMES[kind].one}. Take it out of the scope` : `See every page through this ${NAMES[kind].one} alone`}
      data-on={only || undefined}
      sx={scopeToSx}
    >
      <FilterCenterFocusRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
      {label}
      {only ? (
        <Box component="span" aria-hidden sx={{ color: "text.secondary", fontWeight: 500 }}>
          · take out
        </Box>
      ) : null}
    </Box>
  );
}

const noteSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 0.75,
  m: 0,
  fontSize: 12.5,
  color: "text.secondary",
  "& svg": { color: "primary.main", flex: "none" },
  "& a": { color: "primary.main", fontWeight: 600 },
};

const scopeToSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  flex: "none",
  height: 30,
  px: 1,
  border: 1,
  borderColor: "surface.borderStrong",
  borderRadius: "7px",
  color: "text.secondary",
  fontSize: 13,
  fontWeight: 600,
  textDecoration: "none",
  whiteSpace: "nowrap",
  "&:hover": { color: "primary.main", borderColor: "primary.main" },
  "&[data-on]": {
    color: "primary.main",
    bgcolor: "surface.accentSoft",
    borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 40%, transparent)`,
  },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 1 },
};
