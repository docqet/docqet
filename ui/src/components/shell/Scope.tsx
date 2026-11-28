// docqet:implements capability:initiative-scope
// docqet:implements capability:area-scope
// docqet:implements capability:feature-scope
// docqet:implements capability:persona-scope
// docqet:implements capability:product-view
import { useState, type ReactNode } from "react";
import CheckBoxOutlineBlankRoundedIcon from "@mui/icons-material/CheckBoxOutlineBlankRounded";
import CheckBoxRoundedIcon from "@mui/icons-material/CheckBoxRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import FilterCenterFocusRoundedIcon from "@mui/icons-material/FilterCenterFocusRounded";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import RocketLaunchOutlinedIcon from "@mui/icons-material/RocketLaunchOutlined";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { AreaIcon } from "../names";
import { PersonaIcon } from "../Personas";
import { Indexed, Option, ProjectIcon, Radio, menuSlots, projectCount } from "./ProductPicker";
import { navigate, withParam } from "../../routes";
import { ANY_INITIATIVE, NO_INITIATIVE, SCOPE_PARAM, SCOPE_PARAMS, scopedOf, type Scope, type ScopeKind, type ScopeRelation } from "../../scope";
import type { Initiative, Product, Project } from "../../state";

/* An initiative's mark, wherever one is named. */
export function InitiativeIcon({ size = 16 }: { size?: number }) {
  return <RocketLaunchOutlinedIcon sx={{ fontSize: size, flex: "none", color: "text.secondary" }} />;
}

/* A feature's mark, in the scope. */
function FeatureIcon({ size = 16 }: { size?: number }) {
  return <WidgetsOutlinedIcon sx={{ fontSize: size, flex: "none", color: "secondary.main" }} />;
}

/* An area, feature or persona to choose as a scope, with what it is in a few words. */
export type ScopeChoice = { id: string; name: string; hint?: string };

/* Each kind the scope can be narrowed to many of: what it's called and its mark. */
const KINDS: Record<ScopeKind, { one: string; many: string; icon: (size: number) => ReactNode }> = {
  area: { one: "area", many: "areas", icon: (size) => <AreaIcon size={size} /> },
  feature: { one: "feature", many: "features", icon: (size) => <FeatureIcon size={size} /> },
  persona: { one: "persona", many: "personas", icon: (size) => <PersonaIcon size={size} /> },
};
const KIND_ORDER: ScopeKind[] = ["area", "feature", "persona"];

/* Part of the scope that's on: what it narrows to, and how to take it off. */
type On = { key: string; icon: ReactNode; name: string; detail: string; off: () => void };

/* One of a group's options. */
type Item = { id: string; name: string; hint: ReactNode };

/*
 * The choices by initiative that span every initiative rather than being
 * one: in the group's heading, like All and None over a group where any can
 * be ticked, so they don't read as initiatives themselves.
 */
const SPANS: { id: string | null; label: string; hint: string }[] = [
  { id: null, label: "All", hint: "Everything, including what's in no initiative" },
  { id: ANY_INITIATIVE, label: "In any", hint: "Only what at least one initiative includes" },
  { id: NO_INITIATIVE, label: "In none", hint: "Only what no initiative includes" },
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/*
 * The scope the whole product is seen through, in the header beside the
 * product: by initiative, some areas, some features, some personas and some
 * of the product's projects. By initiative is one choice: everything,
 * what's part of any initiative, what's part of none, or one initiative.
 * Every page and number follows it, counting only what's in all of it. A
 * button opens a menu of every choice, grouped by kind, and stays open so
 * several can be set at once. Beside it, each part that's on is a chip, with
 * a × to take it off, so what's narrowing the page is always in sight: on a
 * phone they wrap under one another rather than being cut short. On a page
 * the scope doesn't apply to, the chips stay but are faded, and say so.
 * With nothing to choose, it's left out.
 */
export default function ScopePicker({
  scope,
  initiatives,
  choices,
  product,
  showing,
  relation,
  onProjects,
}: {
  scope: Scope;
  initiatives: Initiative[];
  /* Every area, feature and persona of the product, through no scope, to choose from. */
  choices: Record<ScopeKind, ScopeChoice[]>;
  product: Product;
  showing: Project[];
  /* How the page showing relates to the scope. */
  relation: ScopeRelation;
  onProjects: (ids: string[]) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const all = product.projects;
  const byInitiative = initiatives.length > 0 || scope.initiative !== null;
  const byKind = (kind: ScopeKind) => choices[kind].length > 1 || scopedOf(scope, kind).length > 0;
  const byProject = all.length > 1;
  if (!byInitiative && !KIND_ORDER.some(byKind) && !byProject) return null;

  const setInitiative = (id: string | null) => navigate(withParam(SCOPE_PARAM.initiative, id));
  /* Every one of a kind ticked is no scope by it at all. */
  const setMany = (kind: ScopeKind, ids: string[]) =>
    navigate(withParam(SCOPE_PARAM[kind], ids.length && ids.length < choices[kind].length ? ids.join(",") : null));
  const nameOf = (kind: ScopeKind, id: string) => choices[kind].find((a) => a.id === id)?.name ?? id;

  const on: On[] = [];
  if (scope.initiative !== null) {
    const id = scope.initiative;
    const [name, detail] =
      id === ANY_INITIATIVE
        ? ["Any initiative", "Initiative: only what's part of at least one"]
        : id === NO_INITIATIVE
          ? ["No initiative", "Initiative: only what's part of none"]
          : [initiatives.find((i) => i.id === id)?.name ?? id, "Initiative: only what's part of it"];
    on.push({ key: "initiative", icon: <InitiativeIcon size={15} />, name, detail, off: () => setInitiative(null) });
  }
  for (const kind of KIND_ORDER) {
    const ids = scopedOf(scope, kind);
    if (!ids.length) continue;
    const k = KINDS[kind];
    on.push({
      key: kind,
      icon: k.icon(15),
      name: ids.length === 1 ? nameOf(kind, ids[0]) : plural(ids.length, k.one, k.many),
      detail: `${k.many[0].toUpperCase()}${k.many.slice(1)}: ${ids.map((id) => nameOf(kind, id)).join(", ")}`,
      off: () => setMany(kind, []),
    });
  }
  if (showing.length < all.length) {
    on.push({
      key: "projects",
      icon: <ProjectIcon size={15} />,
      name: showing.length === 1 ? showing[0].name : `${showing.length} of ${projectCount(all.length)}`,
      detail: `Projects: ${showing.map((p) => p.name).join(", ")}`,
      off: () => onProjects(all.map((p) => p.id)),
    });
  }

  const takeAllOff = () => {
    setAnchor(null);
    const params = new URLSearchParams(window.location.search);
    for (const key of [...SCOPE_PARAMS, "project"]) params.delete(key);
    navigate(params.size ? `?${params}` : window.location.pathname);
  };
  const unscoped = relation.kind === "unscoped" && on.length > 0;

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0, flex: { xs: "1 1 0", sm: "0 1 auto" } }}>
      <Box
        component="button"
        type="button"
        sx={buttonSx}
        aria-haspopup="menu"
        aria-expanded={anchor ? true : undefined}
        aria-label={on.length ? `Scope, ${on.length} on` : "Scope, whole product"}
        data-on={(on.length > 0 && !unscoped) || undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <FilterCenterFocusRoundedIcon aria-hidden sx={{ fontSize: 17 }} />
        <span>Scope</span>
        {on.length ? (
          <Box component="span" aria-hidden sx={countSx}>
            {on.length}
          </Box>
        ) : null}
        <KeyboardArrowDownRoundedIcon aria-hidden sx={{ fontSize: 17, color: "text.disabled" }} />
      </Box>
      {on.length ? (
        <Tooltip title={unscoped ? "This page is the same whatever's in scope" : ""}>
          <Box
            component="ul"
            aria-label={unscoped ? "Scope, not applying to this page" : "Scope"}
            data-unscoped={unscoped || undefined}
            sx={{
              display: "flex",
              flexWrap: { xs: "wrap", sm: "nowrap" },
              gap: 0.5,
              minWidth: 0,
              m: 0,
              p: 0,
              listStyle: "none",
              "&[data-unscoped]": { opacity: 0.45 },
            }}
          >
            {on.map((l) => (
              <Box component="li" key={l.key} sx={{ display: "flex", minWidth: 0 }}>
                <Tooltip title={unscoped ? "" : l.detail}>
                  <Box component="span" sx={chipSx}>
                    <Box component="span" aria-hidden sx={{ display: "inline-flex", "& svg": { color: "primary.main" } }}>
                      {l.icon}
                    </Box>
                    <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {l.name}
                    </Box>
                    <Box component="button" type="button" aria-label={`Take ${l.name} out of the scope`} sx={chipOffSx} onClick={l.off}>
                      <CloseRoundedIcon sx={{ fontSize: 14 }} />
                    </Box>
                  </Box>
                </Tooltip>
              </Box>
            ))}
          </Box>
        </Tooltip>
      ) : (
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" }, fontSize: 12.5, color: "text.disabled", whiteSpace: "nowrap" }}>
          Whole product
        </Box>
      )}
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { ...menuSlots(anchor).paper.sx, minWidth: 280, maxWidth: 380, maxHeight: "min(640px, 80vh)" } } }}
      >
        {byInitiative ? (
          <GroupHead label="Initiative">
            {SPANS.map((q) => {
              const chosen = q.id === scope.initiative;
              return (
                <Tooltip key={q.label} title={q.hint} placement="top">
                  <Box component="button" type="button" sx={quickSx} aria-pressed={chosen} onClick={() => setInitiative(q.id)}>
                    {q.label}
                  </Box>
                </Tooltip>
              );
            })}
          </GroupHead>
        ) : null}
        {byInitiative
          ? initiatives.map((i) => {
              const chosen = i.id === scope.initiative;
              return (
                <MenuItem key={i.id} role="menuitemradio" aria-checked={chosen} selected={chosen} onClick={() => setInitiative(i.id)}>
                  <Radio on={chosen} />
                  <Option icon={<InitiativeIcon />} name={i.name} hint={i.description ?? "Initiative"} />
                </MenuItem>
              );
            })
          : null}
        {KIND_ORDER.filter(byKind).map((kind) => (
          <Many
            key={kind}
            label={KINDS[kind].many[0].toUpperCase() + KINDS[kind].many.slice(1)}
            icon={KINDS[kind].icon(16)}
            items={choices[kind].map((a) => ({ id: a.id, name: a.name, hint: a.hint ?? KINDS[kind].one }))}
            ticked={scopedOf(scope, kind).length ? scopedOf(scope, kind) : choices[kind].map((a) => a.id)}
            onChange={(ids) => setMany(kind, ids)}
          />
        ))}
        {byProject ? (
          <Many
            label="Projects"
            icon={<ProjectIcon size={16} />}
            items={all.map((p) => ({ id: p.id, name: p.name, hint: <Indexed project={p} /> }))}
            ticked={showing.map((p) => p.id)}
            onChange={onProjects}
          />
        ) : null}
        {on.length ? <Divider /> : null}
        {on.length ? (
          <MenuItem onClick={takeAllOff} sx={{ fontSize: 13.5, fontWeight: 550, color: "text.secondary" }}>
            Clear the scope
          </MenuItem>
        ) : null}
      </Menu>
    </Box>
  );
}

/* A heading over a group of the menu's options, with any quick choices at its end. */
function GroupHead({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <Box component="li" role="presentation" sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.25, pt: 1.25, pb: 0.5 }}>
      <Box component="span" sx={{ flex: 1, typography: "overline", color: "text.disabled" }}>
        {label}
      </Box>
      {children}
    </Box>
  );
}

/*
 * A group of options where any can be ticked: those ticked are what's
 * showing, and every one ticked is no lens. Its heading has All, to tick
 * every one, and None, to untick them all and start from nothing, and each
 * option has Only, to tick just it. Nothing ticked would show nothing, so
 * after None nothing changes until one is ticked again, and closing the menu
 * leaves things as they were.
 */
function Many({
  label,
  icon,
  items,
  ticked,
  onChange,
}: {
  label: string;
  icon: ReactNode;
  items: Item[];
  ticked: string[];
  onChange: (ids: string[]) => void;
}) {
  const [cleared, setCleared] = useState(false);
  const shown = cleared ? [] : ticked;
  const every = shown.length === items.length;
  const choose = (ids: string[]) => {
    setCleared(false);
    onChange(items.map((i) => i.id).filter((id) => ids.includes(id)));
  };
  const toggle = (id: string) => {
    if (!shown.includes(id)) return choose([...shown, id]);
    if (shown.length === 1) return setCleared(true);
    choose(shown.filter((x) => x !== id));
  };

  return (
    <>
      <GroupHead label={label}>
        <Box component="button" type="button" sx={quickSx} disabled={every} onClick={() => choose(items.map((i) => i.id))}>
          All
        </Box>
        <Box component="button" type="button" sx={quickSx} disabled={!shown.length} onClick={() => setCleared(true)}>
          None
        </Box>
      </GroupHead>
      {cleared ? (
        <Box component="li" role="presentation" sx={{ px: 1.25, pb: 0.5, fontSize: 12, color: "warning.main" }}>
          Tick at least one. Until then the page stays as it is.
        </Box>
      ) : null}
      {items.map((item) => {
        const on = shown.includes(item.id);
        return (
          <MenuItem key={item.id} role="menuitemcheckbox" aria-checked={on} onClick={() => toggle(item.id)} sx={rowSx}>
            {on ? (
              <CheckBoxRoundedIcon aria-hidden sx={{ fontSize: 18, flex: "none", color: "primary.main" }} />
            ) : (
              <CheckBoxOutlineBlankRoundedIcon aria-hidden sx={{ fontSize: 18, flex: "none", color: "text.disabled" }} />
            )}
            <Option icon={icon} name={item.name} hint={item.hint} />
            {/* A shortcut for ticking just this one, which None then a tick also does, so it's left out of the keyboard's way. */}
            <Box
              component="button"
              type="button"
              tabIndex={-1}
              aria-hidden
              className="only"
              sx={[quickSx, { flex: "none" }]}
              onClick={(e) => {
                e.stopPropagation();
                choose([item.id]);
              }}
            >
              Only
            </Box>
          </MenuItem>
        );
      })}
    </>
  );
}

/* A small text button: a group's quick choices, and an option's Only. A quick choice that's a state, not an action, is tinted while it's on. */
const quickSx: SystemStyleObject<Theme> = {
  px: 0.75,
  py: "1px",
  border: 0,
  borderRadius: "4px",
  bgcolor: "transparent",
  color: "primary.main",
  font: "inherit",
  fontSize: 12,
  fontWeight: 600,
  cursor: "pointer",
  "&:hover": { bgcolor: "surface.accentSoft" },
  "&:disabled": { color: "text.disabled", cursor: "default", bgcolor: "transparent" },
  "&[aria-pressed=true]": { color: "text.primary", bgcolor: "surface.accentSoft", cursor: "default" },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main" },
};

/* An option where any can be ticked: its Only shows when it's pointed at or focused. */
const rowSx: SystemStyleObject<Theme> = {
  "& .only": { visibility: "hidden" },
  "&:hover .only, &.Mui-focusVisible .only": { visibility: "visible" },
};

/* The button opening the scope: outlined while nothing narrows it, tinted once something does. */
const buttonSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  flex: "none",
  height: 30,
  pl: 0.875,
  pr: 0.5,
  border: 1,
  borderColor: "divider",
  borderRadius: "7px",
  bgcolor: "transparent",
  color: "text.secondary",
  font: "inherit",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
  "&:hover, &[aria-expanded=true]": { color: "text.primary", bgcolor: "surface.accentSoft" },
  "&[data-on]": { color: "primary.main", borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 40%, transparent)` },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 1 },
};

/* How many parts of the scope are on, as a small badge in the button. */
const countSx: SystemStyleObject<Theme> = {
  display: "inline-grid",
  placeItems: "center",
  minWidth: 17,
  height: 17,
  px: 0.5,
  borderRadius: "9px",
  bgcolor: "primary.main",
  color: "primary.contrastText",
  fontSize: 11,
  fontWeight: 700,
  fontVariantNumeric: "tabular-nums",
};

/* Part of the scope that's on: its mark and name, cut short if the bar is narrow, then its ×. */
const chipSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  minWidth: 0,
  maxWidth: 220,
  height: 26,
  pl: 0.875,
  pr: 0.25,
  borderRadius: "13px",
  bgcolor: "surface.accentSoft",
  color: "text.primary",
  fontSize: 12.5,
  fontWeight: 600,
};

/* A chip's ×. */
const chipOffSx: SystemStyleObject<Theme> = {
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  width: 20,
  height: 20,
  p: 0,
  border: 0,
  borderRadius: "50%",
  bgcolor: "transparent",
  color: "text.secondary",
  cursor: "pointer",
  "&:hover": { color: "text.primary", bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 8%, transparent)` },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main" },
};
