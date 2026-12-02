// docqet:implements capability:narrow-to-features
// docqet:implements capability:narrow-to-personas
import FilterCenterFocusRoundedIcon from "@mui/icons-material/FilterCenterFocusRounded";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { withParam } from "../../routes";
import { SCOPE_PARAM, scopeOf, scopedOf, type ScopeKind } from "../../scope";

const NAMES: Record<ScopeKind | "initiative", { one: string; many: string }> = {
  initiative: { one: "initiative", many: "initiatives" },
  area: { one: "area", many: "areas" },
  feature: { one: "feature", many: "features" },
  persona: { one: "persona", many: "personas" },
};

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
    <Tooltip
      title={only ? `Everything is seen through this ${NAMES[kind].one}. Take it out of the scope` : `See every page through this ${NAMES[kind].one} alone`}
    >
      <Box component="a" href={href} data-on={only || undefined} sx={scopeToSx}>
        <FilterCenterFocusRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
        {label}
        {only ? (
          <Box component="span" aria-hidden sx={{ color: "text.secondary", fontWeight: 500 }}>
            · take out
          </Box>
        ) : null}
      </Box>
    </Tooltip>
  );
}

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
