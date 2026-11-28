// docqet:implements capability:initiative-scope
// docqet:implements capability:area-scope
// docqet:implements capability:product-view
import { useState, type ReactNode } from "react";
import CheckBoxOutlineBlankRoundedIcon from "@mui/icons-material/CheckBoxOutlineBlankRounded";
import CheckBoxRoundedIcon from "@mui/icons-material/CheckBoxRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import FilterListRoundedIcon from "@mui/icons-material/FilterListRounded";
import KeyboardArrowDownRoundedIcon from "@mui/icons-material/KeyboardArrowDownRounded";
import RocketLaunchOutlinedIcon from "@mui/icons-material/RocketLaunchOutlined";
import Box from "@mui/material/Box";
import Divider from "@mui/material/Divider";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { AreaIcon } from "../names";
import { Indexed, Option, ProjectIcon, Radio, menuSlots, projectCount } from "./ProductPicker";
import { navigate, withParam } from "../../routes";
import { ANY_INITIATIVE, NO_INITIATIVE, type Scope } from "../../scope";
import type { Initiative, Product, Project } from "../../state";

/* An initiative's mark, wherever one is named. */
export function InitiativeIcon({ size = 16 }: { size?: number }) {
  return <RocketLaunchOutlinedIcon sx={{ fontSize: size, flex: "none", color: "text.secondary" }} />;
}

/* An area to choose as a lens. */
export type AreaChoice = { id: string; name: string; description?: string };

/* A lens that's on: what it narrows to, and how to take it off. */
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
 * The lenses the whole product is seen through, in the header beside the
 * product: by initiative, some areas and some of the product's projects. By
 * initiative is one choice: everything, what's part of any initiative, what's
 * part of none, or one initiative. The first three are quick choices in the
 * group's heading and the initiatives are the options under it.
 * Every page and number follows them, counting only what's in all of them. A
 * button opens a menu of every lens, grouped by kind, and stays open so
 * several can be set at once. Beside it, each lens that's on is a chip, with
 * a × to take it off, so what's narrowing the page is always in sight: on a
 * phone they wrap under one another rather than being cut short. With
 * nothing to choose, it's left out.
 */
export default function Lenses({
  scope,
  initiatives,
  areas,
  product,
  showing,
  onProjects,
}: {
  scope: Scope;
  initiatives: Initiative[];
  areas: AreaChoice[];
  product: Product;
  showing: Project[];
  onProjects: (ids: string[]) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const all = product.projects;
  const byInitiative = initiatives.length > 0 || scope.initiative !== null;
  const byArea = areas.length > 1 || scope.areas.length > 0;
  const byProject = all.length > 1;
  if (!byInitiative && !byArea && !byProject) return null;

  const setInitiative = (id: string | null) => navigate(withParam("scope", id));
  /* Every area ticked is no lens at all. */
  const setAreas = (ids: string[]) => navigate(withParam("areas", ids.length && ids.length < areas.length ? ids.join(",") : null));
  const areaName = (id: string) => areas.find((a) => a.id === id)?.name ?? id;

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
  if (scope.areas.length) {
    on.push({
      key: "areas",
      icon: <AreaIcon size={15} />,
      name: scope.areas.length === 1 ? areaName(scope.areas[0]) : plural(scope.areas.length, "area", "areas"),
      detail: `Areas: ${scope.areas.map(areaName).join(", ")}`,
      off: () => setAreas([]),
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
    for (const key of ["scope", "areas", "project"]) params.delete(key);
    navigate(params.size ? `?${params}` : window.location.pathname);
  };

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0, flex: { xs: "1 1 0", sm: "0 1 auto" } }}>
      <Box
        component="button"
        type="button"
        sx={buttonSx}
        aria-haspopup="menu"
        aria-expanded={anchor ? true : undefined}
        aria-label={on.length ? `Lenses, ${on.length} on` : "Lenses, none on"}
        data-on={on.length > 0 || undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <FilterListRoundedIcon aria-hidden sx={{ fontSize: 17 }} />
        <span>Lenses</span>
        {on.length ? (
          <Box component="span" aria-hidden sx={countSx}>
            {on.length}
          </Box>
        ) : null}
        <KeyboardArrowDownRoundedIcon aria-hidden sx={{ fontSize: 17, color: "text.disabled" }} />
      </Box>
      {on.length ? (
        <Box
          component="ul"
          aria-label="Lenses on"
          sx={{ display: "flex", flexWrap: { xs: "wrap", sm: "nowrap" }, gap: 0.5, minWidth: 0, m: 0, p: 0, listStyle: "none" }}
        >
          {on.map((l) => (
            <Box component="li" key={l.key} sx={{ display: "flex", minWidth: 0 }}>
              <Tooltip title={l.detail}>
                <Box component="span" sx={chipSx}>
                  <Box component="span" aria-hidden sx={{ display: "inline-flex", "& svg": { color: "primary.main" } }}>
                    {l.icon}
                  </Box>
                  <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {l.name}
                  </Box>
                  <Box component="button" type="button" aria-label={`Take off ${l.name}`} sx={chipOffSx} onClick={l.off}>
                    <CloseRoundedIcon sx={{ fontSize: 14 }} />
                  </Box>
                </Box>
              </Tooltip>
            </Box>
          ))}
        </Box>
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
        slotProps={{ paper: { sx: { ...menuSlots(anchor).paper.sx, minWidth: 280, maxWidth: 380 } } }}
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
        {byArea ? (
          <Many
            label="Areas"
            icon={<AreaIcon size={16} />}
            items={areas.map((a) => ({ id: a.id, name: a.name, hint: a.description ?? "Area" }))}
            ticked={scope.areas.length ? scope.areas : areas.map((a) => a.id)}
            onChange={setAreas}
          />
        ) : null}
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
            Take every lens off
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

/* The button opening the lenses: outlined while none is on, tinted once one is. */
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

/* How many lenses are on, as a small badge in the button. */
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

/* A lens that's on: its mark and name, cut short if the bar is narrow, then its ×. */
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
