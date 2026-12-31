// docqet:implements capability:narrow-to-an-initiative
// docqet:implements capability:narrow-to-areas
// docqet:implements capability:narrow-to-features
// docqet:implements capability:narrow-to-personas
// docqet:implements capability:view-a-product
import { Fragment, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import CheckBoxOutlineBlankRoundedIcon from "@mui/icons-material/CheckBoxOutlineBlankRounded";
import CheckBoxRoundedIcon from "@mui/icons-material/CheckBoxRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import FilterCenterFocusRoundedIcon from "@mui/icons-material/FilterCenterFocusRounded";
import RocketLaunchOutlinedIcon from "@mui/icons-material/RocketLaunchOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Snackbar from "@mui/material/Snackbar";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { AreaIcon } from "../names";
import { PersonaIcon } from "../Personas";
import { LastChanged, Option, ProjectIcon, Radio } from "./ProductPicker";
import { navigate, withParams } from "../../routes";
import {
  ANY_INITIATIVE,
  NO_INITIATIVE,
  SCOPE_PARAM,
  SCOPE_PARAMS,
  announceDropped,
  offeredIn,
  scopeParams,
  scopedOf,
  useDropped,
  withinParents,
  type Scope,
  type ScopeChoices,
  type ScopeKind,
  type ScopeRelation,
} from "../../scope";
import type { Product, Project } from "../../state";

/* An initiative's mark, wherever one is named. */
export function InitiativeIcon({ size = 16 }: { size?: number }) {
  return <RocketLaunchOutlinedIcon sx={{ fontSize: size, flex: "none", color: "text.secondary" }} />;
}

function FeatureIcon({ size = 16 }: { size?: number }) {
  return <WidgetsOutlinedIcon sx={{ fontSize: size, flex: "none", color: "secondary.main" }} />;
}

/* The parts of the scope, in the order they nest: projects hold areas, areas hold features, and initiatives and personas cut across them. */
export type ScopePart = "project" | "area" | "feature" | "initiative" | "persona";

const PARTS: Record<ScopePart, { one: string; many: string; icon: (size: number) => ReactNode }> = {
  project: { one: "project", many: "Projects", icon: (size) => <ProjectIcon size={size} /> },
  area: { one: "area", many: "Areas", icon: (size) => <AreaIcon size={size} /> },
  feature: { one: "feature", many: "Features", icon: (size) => <FeatureIcon size={size} /> },
  initiative: { one: "initiative", many: "Initiative", icon: (size) => <InitiativeIcon size={size} /> },
  persona: { one: "persona", many: "Personas", icon: (size) => <PersonaIcon size={size} /> },
};

/* Everything the scope's parts read: what it is now, what can be chosen, and the product's projects with those showing. */
type ScopeProps = {
  scope: Scope;
  choices: ScopeChoices;
  product: Product;
  showing: Project[];
  onProjects: (ids: string[]) => void;
};

/* A change to the scope, with whatever it leaves outside what holds it taken out, saying what went. */
function change(next: Scope, props: ScopeProps) {
  const ids = props.showing.map((p) => p.id);
  const { scope, dropped } = withinParents(next, ids, props.choices);
  const params = new URLSearchParams(window.location.search);
  for (const [k, v] of Object.entries(scopeParams(scope))) {
    if (v === null) params.delete(k);
    else params.set(k, v);
  }
  navigate(withParams(params));
  announceDropped(dropped);
}

function clearAll() {
  const params = new URLSearchParams(window.location.search);
  for (const key of [...SCOPE_PARAMS, "project"]) params.delete(key);
  navigate(withParams(params));
}

/* ——— What's on ——— */

/* One thing in the scope: its part, its name, and how to take it, and only it, out. */
type On = { part: ScopePart; key: string; name: string; detail?: string; off: () => void };

/* Everything in the scope, one apiece, in the order its parts nest. */
function onOf(props: ScopeProps): On[] {
  const { scope, choices, product, showing } = props;
  const nameOf = (kind: ScopeKind | "initiative", id: string) => choices[kind].find((c) => c.id === id)?.name ?? id;
  const on: On[] = [];
  if (showing.length < product.projects.length) {
    const all = product.projects.map((p) => p.id);
    for (const p of showing) {
      const rest = showing.filter((q) => q.id !== p.id).map((q) => q.id);
      /* Taking out the only project showing shows them all, as clearing it would. */
      on.push({ part: "project", key: `project:${p.id}`, name: p.name, off: () => props.onProjects(rest.length ? rest : all) });
    }
  }
  const many = (kind: ScopeKind) => {
    const key = kind === "area" ? "areas" : kind === "feature" ? "features" : "personas";
    const ids = scopedOf(scope, kind);
    for (const id of ids)
      on.push({
        part: kind,
        key: `${kind}:${id}`,
        name: nameOf(kind, id),
        off: () => change({ ...scope, [key]: ids.filter((x) => x !== id) }, props),
      });
  };
  many("area");
  many("feature");
  if (scope.initiative) {
    const id = scope.initiative;
    const [name, detail] =
      id === ANY_INITIATIVE
        ? ["In any initiative", "Only what's part of at least one"]
        : id === NO_INITIATIVE
          ? ["In no initiative", "Only what's part of none"]
          : [nameOf("initiative", id), undefined];
    on.push({ part: "initiative", key: `initiative:${id}`, name, detail, off: () => change({ ...scope, initiative: null }, props) });
  }
  many("persona");
  return on;
}

/* How long the pointer must be off the scope before its list goes, so crossing to the list doesn't drop it. */
const IN_DELAY = 140;

/*
 * The scope, in the top bar beside the guide: its mark, and how many
 * things are in scope, tinted while any are, so that something's in scope is
 * in sight at a glance on every page. Pointed at, or reached with the
 * keyboard, it drops a list under it naming each thing in scope on a line
 * of its own, never grouped by part, cut short where it's long, and nothing
 * to do there: clicking it, or anywhere on the list, opens the panel, its
 * search ready, where the scope is changed. On a touch screen, where nothing
 * is pointed at, a tap opens the panel. A page listing the kind the scope is
 * narrowed by says in the list that it lists only those, with a link to
 * them all, and a page the scope doesn't apply to says so, with the scope
 * faded. When a change takes something out of the scope, it says what, for
 * a few seconds.
 */
export function ScopeButton(props: ScopeProps & { relation: ScopeRelation; onOpen: (part: ScopePart | null) => void }) {
  const { relation, onOpen } = props;
  const [dropped, clearDropped] = useDropped();
  const [out, setOut] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = (to: boolean, after = 0) => {
    window.clearTimeout(timer.current);
    if (after) timer.current = window.setTimeout(() => setOut(to), after);
    else setOut(to);
  };
  const on = onOf(props);
  const unscoped = relation.kind === "unscoped" && on.length > 0;
  const self = relation.kind === "self" ? selfNotes(relation.of, props.scope) : null;
  const said = on.map((o) => `${PARTS[o.part].one} ${o.name}`).join(", ");
  return (
    <Box
      data-on={on.length > 0 || undefined}
      data-unscoped={unscoped || undefined}
      data-out={out || undefined}
      sx={{ position: "relative", flex: "none", display: "flex" }}
      onPointerEnter={(e) => e.pointerType === "mouse" && show(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && show(false, IN_DELAY)}
      /* Reached with the keyboard from outside, it drops its list; focus put back on it after the panel closes doesn't drop it again. */
      onFocus={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && e.target.matches(":focus-visible")) show(true);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape" && out) show(false);
      }}
      /* A click on it or anywhere on its list opens the panel, except on a link the list says. */
      onClick={(e) => {
        if ((e.target as Element).closest("a")) return;
        show(false);
        onOpen(null);
      }}
    >
      <Box
        component="button"
        type="button"
        aria-haspopup="dialog"
        aria-label={on.length ? `Scope, ${on.length} in it: ${said}. Change it` : "Scope, whole product. Change it"}
        sx={scopeButtonSx}
      >
        <FilterCenterFocusRoundedIcon aria-hidden sx={{ fontSize: 20 }} />
        {on.length ? (
          <Box component="span" aria-hidden key={on.length} sx={countSx}>
            {on.length}
          </Box>
        ) : null}
      </Box>
      <Box sx={dropSx}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 0.75, px: 1.5, pt: 1.25, pb: 0.75 }}>
          <Box component="span" sx={{ fontSize: 13, fontWeight: 700, color: "primary.main" }}>
            {on.length ? "Filtered by scope" : "Scope"}
          </Box>
          <Box component="span" sx={{ fontSize: 12, color: "text.secondary" }}>
            {on.length ? `${on.length} applied` : "Whole product"}
          </Box>
        </Box>
        {on.length ? (
          <Box component="ul" sx={{ m: 0, px: 1.5, pb: 1, listStyle: "none", maxHeight: "min(60vh, 440px)", overflowY: "auto", opacity: unscoped ? 0.5 : 1 }}>
            {on.map((o) => (
              <Tooltip key={o.key} title={o.detail ?? o.name}>
                <Box component="li" sx={lineSx}>
                  <Box component="span" sx={{ display: "inline-flex", flex: "none" }}>
                    {PARTS[o.part].icon(15)}
                  </Box>
                  <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {o.name}
                  </Box>
                </Box>
              </Tooltip>
            ))}
          </Box>
        ) : (
          <Box component="p" sx={{ m: 0, px: 1.5, pb: 1.25, fontSize: 12, color: "text.secondary" }}>
            Every page shows everything. Click to narrow it.
          </Box>
        )}
        {unscoped || self ? (
          <Box
            sx={{
              px: 1.5,
              py: 1,
              display: "flex",
              flexDirection: "column",
              gap: 0.5,
              borderTop: 1,
              borderColor: "divider",
              fontSize: 12,
              color: "text.secondary",
              "& a": { color: "primary.main", fontWeight: 600 },
            }}
          >
            {unscoped ? <span>This page is the same whatever&rsquo;s in scope.</span> : null}
            {self}
          </Box>
        ) : null}
      </Box>
      <Snackbar
        open={dropped !== null}
        autoHideDuration={6000}
        onClose={clearDropped}
        message={dropped}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </Box>
  );
}

/*
 * A slim bar under the top bar, there on every page while anything is in
 * scope, so a narrowed view is never mistaken for the whole product. It's
 * chrome rather than page, marked in the accent at its left edge, says the
 * view is filtered, names everything in scope as a chip
 * lit the way a list's active filter is, with a × to take just it out, and
 * then, quietly, offers to change or clear the scope. Where the page doesn't
 * follow the scope, it says so, with the chips faded and the accent grey.
 */
export function ScopeNotice(props: ScopeProps & { relation: ScopeRelation; onOpen: (part: ScopePart | null) => void }) {
  const { relation, onOpen } = props;
  const on = onOf(props);
  if (!on.length) return null;
  const unscoped = relation.kind === "unscoped";
  const self = relation.kind === "self" ? selfNotes(relation.of, props.scope) : null;
  return (
    <Box component="section" aria-label="Scope applied" data-unscoped={unscoped || undefined} sx={noticeSx}>
      <Box component="span" sx={noticeLabelSx}>
        <FilterCenterFocusRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
        {unscoped ? <>Scope doesn&rsquo;t apply here</> : "Filtered to"}
      </Box>
      <Box component="ul" aria-label="In scope now" sx={noticeChipsSx}>
        {on.map((o) => (
          <OnChip key={o.key} on={o} lit />
        ))}
      </Box>
      <Box component="span" aria-hidden sx={{ width: "1px", height: 16, bgcolor: "divider", mx: 0.5 }} />
      <Box component="button" type="button" sx={noticeActionSx} onClick={() => onOpen(null)}>
        Edit
      </Box>
      <Box component="button" type="button" sx={noticeActionSx} onClick={clearAll}>
        Clear all
      </Box>
      {self ? <Box sx={{ flexBasis: { xs: "100%", lg: "auto" }, ml: { lg: "auto" }, color: "text.secondary" }}>{self}</Box> : null}
    </Box>
  );
}

/* A thing in scope as a chip, cut short past one width, with a × to take just it out; lit in the accent, as an active filter is, in the line under the top bar. */
function OnChip({ on: o, lit = false }: { on: On; lit?: boolean }) {
  return (
    <Tooltip title={o.detail ?? o.name}>
      <Box component="li" sx={[summaryChipSx, lit && litChipSx]}>
        <Box component="span" aria-hidden sx={{ display: "inline-flex", flex: "none" }}>
          {PARTS[o.part].icon(14)}
        </Box>
        <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {o.name}
        </Box>
        <Box component="button" type="button" aria-label={`Take ${o.name} out of the scope`} sx={offSx} onClick={o.off}>
          <CloseRoundedIcon sx={{ fontSize: 13 }} />
        </Box>
      </Box>
    </Tooltip>
  );
}

/* What a page says for each kind it lists that's in the scope, or null when none is. */
function selfNotes(of: (ScopeKind | "initiative")[], scope: Scope): ReactNode {
  const notes = of.flatMap((kind) => {
    const note = selfNote(kind, scope);
    return note ? [<div key={kind}>{note}</div>] : [];
  });
  return notes.length ? notes : null;
}

/* What a page listing a kind the scope is narrowed by says: that it lists only those, and how to see them all. */
function selfNote(of: ScopeKind | "initiative", scope: Scope): ReactNode {
  const n =
    of === "initiative" ? (scope.initiative && scope.initiative !== ANY_INITIATIVE && scope.initiative !== NO_INITIATIVE ? 1 : 0) : scopedOf(scope, of).length;
  if (!n) return null;
  const one = PARTS[of].one;
  const params = new URLSearchParams(window.location.search);
  params.delete(SCOPE_PARAM[of]);
  return (
    <span>
      This page lists only {n === 1 ? `the ${one}` : `the ${n} ${one}s`} in scope. <a href={withParams(params)}>Show every {one}</a>
    </span>
  );
}

/* ——— Changing it ——— */

/* Whether an option matches what's typed: its name or what's said under it. */
const matches = (q: string, name: string, hint?: ReactNode) => !q || `${name} ${typeof hint === "string" ? hint : ""}`.toLowerCase().includes(q);

/*
 * The panel the scope is changed in, coming out of the right edge, with the
 * page in view behind it following each change as it's made. At the top,
 * how many things are in scope and a way to clear it, then each thing in
 * scope as a chip of its own, never grouped by part, cut short past one
 * width, with a × to take just it out. Under them, one search finds options
 * in every part at once, opened ready when the panel is opened from the
 * tab rather than at a part. Then a section per part, in the order they nest, each
 * folding open and shut, offering only what's within the parts above it:
 * the areas in the projects showing, the features in those and in the
 * areas chosen, grouped by area, and the initiatives and personas with
 * something in the features left. Each says how many it isn't offering and
 * why. A part with something chosen, or the one it was opened at, starts
 * open; while searching, every part with a match is open and the rest are
 * left out. Choosing something that leaves a part below with something
 * outside it takes that out, and says so.
 */
export function ScopeDrawer(props: ScopeProps & { open: boolean; focus: ScopePart | null; onClose: () => void }) {
  return (
    <Drawer
      anchor="right"
      open={props.open}
      onClose={props.onClose}
      slotProps={{ paper: { sx: { width: { xs: "100%", sm: 400 }, bgcolor: "background.paper", backgroundImage: "none" } } }}
    >
      <ScopePanel {...props} />
    </Drawer>
  );
}

/* The panel's contents, which the drawer mounts afresh each time it opens, so each opening starts from what's chosen then. */
function ScopePanel(props: ScopeProps & { focus: ScopePart | null; onClose: () => void }) {
  const { focus, onClose, scope, choices, product, showing, onProjects } = props;
  const ids = showing.map((p) => p.id);
  const byProject = ids.length < product.projects.length;
  const offered = offeredIn(scope, ids, choices);
  const on = onOf(props);
  const [query, setQuery] = useState("");
  /* The parts with something chosen start open, and the one it was opened at. */
  const [expanded, setExpanded] = useState<Set<ScopePart>>(() => new Set([...on.map((o) => o.part), ...(focus ? [focus] : [])]));
  const q = query.trim().toLowerCase();

  /* Opened at a part, it scrolls to it. */
  useEffect(() => {
    if (!focus) return;
    const id = requestAnimationFrame(() => document.getElementById(`scope-part-${focus}`)?.scrollIntoView({ block: "start" }));
    return () => cancelAnimationFrame(id);
  }, [focus]);
  const toggle = (part: ScopePart) =>
    setExpanded((now) => {
      const next = new Set(now);
      if (next.has(part)) next.delete(part);
      else next.add(part);
      return next;
    });
  const section = (part: ScopePart) => ({ query: q, expanded: q !== "" || expanded.has(part), onToggle: () => toggle(part) });

  /*
   * Every one offered ticked is no scope by that kind. Not so for areas:
   * every area still leaves out the features in none, so those ticked are
   * the scope, and none ticked is no scope.
   */
  const setMany = (kind: ScopeKind, picked: string[]) => {
    const all = offered[kind].size;
    const key = kind === "area" ? "areas" : kind === "feature" ? "features" : "personas";
    change({ ...scope, [key]: kind === "area" || picked.length < all ? picked : [] }, props);
  };
  const ticked = (kind: ScopeKind) => (scopedOf(scope, kind).length ? scopedOf(scope, kind) : [...offered[kind]]);

  const areaChosen = scope.areas.length > 0;
  const structureNarrowed = byProject || areaChosen || scope.features.length > 0;
  const acrossWhy = byProject && !areaChosen && !scope.features.length ? "aren't in the projects showing" : "have nothing in the areas and features chosen";
  /* By area, in the areas' order, those in none last, so each area heads its own. */
  const areaOrder = (id: string | null | undefined) => {
    const i = choices.area.findIndex((a) => a.id === id);
    return i < 0 ? choices.area.length : i;
  };
  const offeredFeatures = choices.feature.filter((f) => offered.feature.has(f.id)).sort((a, b) => areaOrder(a.area) - areaOrder(b.area));
  const areaName = (id: string | null | undefined) => (id ? (choices.area.find((a) => a.id === id)?.name ?? id) : "In no area");

  const parts: ReactNode[] = [];
  if (product.projects.length > 1)
    parts.push(
      <Many
        key="project"
        part="project"
        {...section("project")}
        items={product.projects.map((p) => ({ id: p.id, name: p.name, hint: <LastChanged project={p} /> }))}
        ticked={ids}
        onChange={onProjects}
      />,
    );
  /* Even a product's only area is worth choosing, since features can be in none. */
  if (choices.area.length || scope.areas.length)
    parts.push(
      <Many
        key="area"
        part="area"
        {...section("area")}
        items={choices.area.filter((a) => offered.area.has(a.id)).map((a) => ({ id: a.id, name: a.name, hint: a.hint ?? "Area" }))}
        hidden={choices.area.filter((a) => !offered.area.has(a.id)).map((a) => a.name)}
        why="aren't in the projects showing"
        ticked={scope.areas}
        optional="Everything, including what's in no area"
        onChange={(picked) => setMany("area", picked)}
      />,
    );
  if (choices.feature.length > 1 || scope.features.length)
    parts.push(
      <Many
        key="feature"
        part="feature"
        {...section("feature")}
        items={offeredFeatures.map((f) => ({
          id: f.id,
          name: f.name,
          hint: f.hint ?? "Feature",
          group: scope.areas.length === 1 ? undefined : areaName(f.area),
        }))}
        hidden={choices.feature.filter((f) => !offered.feature.has(f.id)).map((f) => f.name)}
        why={areaChosen ? "aren't in the areas chosen" : "aren't in the projects showing"}
        ticked={ticked("feature")}
        onChange={(picked) => setMany("feature", picked)}
      />,
    );
  if (choices.initiative.length || scope.initiative)
    parts.push(
      <InitiativePart
        key="initiative"
        {...section("initiative")}
        scope={scope}
        items={choices.initiative.filter((i) => offered.initiative.has(i.id))}
        hidden={choices.initiative.filter((i) => !offered.initiative.has(i.id)).map((i) => i.name)}
        why={structureNarrowed ? acrossWhy : ""}
        onChange={(id) => change({ ...scope, initiative: id }, props)}
      />,
    );
  if (choices.persona.length > 1 || scope.personas.length)
    parts.push(
      <Many
        key="persona"
        part="persona"
        {...section("persona")}
        items={choices.persona.filter((p) => offered.persona.has(p.id)).map((p) => ({ id: p.id, name: p.name, hint: p.hint ?? "Persona" }))}
        hidden={choices.persona.filter((p) => !offered.persona.has(p.id)).map((p) => p.name)}
        why={acrossWhy}
        ticked={ticked("persona")}
        onChange={(picked) => setMany("persona", picked)}
      />,
    );
  /* While searching, whether any part has a match, to say so when none has. */
  const anyMatch =
    !q ||
    [
      ...(product.projects.length > 1 ? product.projects.map((p) => p.name) : []),
      ...choices.area.filter((a) => offered.area.has(a.id)).map((a) => `${a.name} ${a.hint ?? ""}`),
      ...offeredFeatures.map((f) => `${f.name} ${f.hint ?? ""}`),
      ...choices.initiative.filter((i) => offered.initiative.has(i.id)).map((i) => `${i.name} ${i.hint ?? ""}`),
      ...choices.persona.filter((p) => offered.persona.has(p.id)).map((p) => `${p.name} ${p.hint ?? ""}`),
    ].some((text) => text.toLowerCase().includes(q));

  const findLabel = product.projects.length > 1 ? "Find a project, area, feature, initiative or persona" : "Find an area, feature, initiative or persona";

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box component="header" sx={{ px: 2.5, pt: 2, pb: 1.5, borderBottom: 1, borderColor: "divider" }}>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
          <Box sx={{ flex: 1 }}>
            <Box component="h2" sx={{ display: "flex", alignItems: "center", gap: 0.75, m: 0, fontSize: 18, fontWeight: 700 }}>
              <FilterCenterFocusRoundedIcon sx={{ fontSize: 20, color: "primary.main" }} />
              Scope
            </Box>
            <Box component="p" sx={{ m: 0, mt: 0.5, fontSize: 13, color: "text.secondary" }}>
              Every page, list and figure shows only what&rsquo;s in all of this. Each part offers only what&rsquo;s within the parts above it.
            </Box>
          </Box>
          <IconButton aria-label="Close" onClick={onClose} size="small">
            <CloseRoundedIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Box>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mt: 1.5, minHeight: 26 }}>
          <Box component="span" aria-live="polite" sx={{ fontSize: 12.5, fontWeight: 600, color: on.length ? "text.primary" : "text.secondary" }}>
            {on.length ? `${on.length} in scope` : "Nothing in scope: the whole product"}
          </Box>
          {on.length ? (
            <Box component="button" type="button" sx={[textButtonSx, { mr: -0.75 }]} onClick={clearAll}>
              Clear the scope
            </Box>
          ) : null}
        </Box>
        {on.length ? (
          <Box component="ul" aria-label="In scope now" sx={summarySx}>
            {on.map((o) => (
              <OnChip key={o.key} on={o} />
            ))}
          </Box>
        ) : null}
        <Box component="label" sx={searchSx}>
          <SearchRoundedIcon aria-hidden sx={{ fontSize: 17, color: "text.disabled" }} />
          <Box
            component="input"
            type="search"
            /* Opened from the tab rather than at a part, it's to find something, so the search is ready. */
            autoFocus={!focus}
            value={query}
            placeholder={findLabel}
            aria-label={findLabel}
            onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
            sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, bgcolor: "transparent", color: "text.primary", font: "inherit", fontSize: 13.5 }}
          />
        </Box>
      </Box>
      <Box sx={{ flex: 1, overflowY: "auto", px: 1, py: 1 }}>
        {parts}
        {!anyMatch ? (
          <Box component="p" sx={{ m: 0, px: 1.5, py: 2, fontSize: 13, color: "text.disabled" }}>
            Nothing in what can be chosen matches &ldquo;{query.trim()}&rdquo;.
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}

/* What every part's section takes: what's typed, whether it's open, and how to fold it. */
type SectionProps = { query: string; expanded: boolean; onToggle: () => void };

/* A part's heading, which folds its section open and shut, with how much is chosen, and its quick choices while it's open. */
function PartHead({
  part,
  note,
  expanded,
  onToggle,
  children,
}: {
  part: ScopePart;
  note: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  return (
    <Box
      id={`scope-part-${part}`}
      sx={{ display: "flex", alignItems: "center", gap: 0.5, scrollMarginTop: 8, borderRadius: "6px", "&:hover": { bgcolor: "action.hover" } }}
    >
      <Box component="button" type="button" aria-expanded={expanded} aria-controls={`scope-part-${part}-options`} onClick={onToggle} sx={partToggleSx}>
        <ChevronRightRoundedIcon
          aria-hidden
          sx={{ fontSize: 18, color: "text.disabled", transition: "transform 120ms", transform: expanded ? "rotate(90deg)" : "none" }}
        />
        <Box component="span" aria-hidden sx={{ display: "inline-flex" }}>
          {PARTS[part].icon(16)}
        </Box>
        <Box component="h3" sx={{ m: 0, fontSize: 13.5, fontWeight: 650, color: "text.primary" }}>
          {PARTS[part].many}
        </Box>
        <Box component="span" sx={{ fontSize: 12, color: "text.disabled" }}>
          {note}
        </Box>
      </Box>
      {expanded ? <Box sx={{ display: "flex", gap: 0.25, pr: 0.5 }}>{children}</Box> : null}
    </Box>
  );
}

/* What a part isn't offering, and why, with their names on pointing at it. */
function Hidden({ names, part, why }: { names: string[]; part: ScopePart; why: string }) {
  if (!names.length || !why) return null;
  const one = PARTS[part].one;
  return (
    <Tooltip title={names.join(", ")} placement="left">
      <Box component="p" tabIndex={0} sx={{ m: 0, mx: 1, mt: 0.5, mb: 0.5, fontSize: 12, color: "text.disabled", cursor: "default", width: "fit-content" }}>
        {names.length} {names.length === 1 ? `${one} isn't` : `${one}s aren't`} offered:{" "}
        {names.length === 1 ? why.replace(/^aren't/, "isn't").replace(/^have/, "has") : why}.
      </Box>
    </Tooltip>
  );
}

/* One of a part's options, and the group it's listed under, if any, such as a feature's area. */
type Item = { id: string; name: string; hint: ReactNode; group?: string };

/*
 * A part where any can be ticked: those ticked are what's in scope, and
 * every one ticked is none chosen. Its heading has All and None, and each
 * option Only, to tick just it. Nothing ticked would show nothing, so after
 * None nothing changes until one is ticked again. While searching, it lists
 * only what matches, and is left out when nothing does.
 *
 * An `optional` part starts with nothing ticked, which is everything, as
 * its All says, and ticking any narrows to those. It's for a part whose
 * options don't cover everything, so every one ticked still narrows.
 */
function Many({
  part,
  query,
  expanded,
  onToggle,
  items,
  hidden = [],
  why = "",
  ticked,
  optional,
  onChange,
}: SectionProps & {
  part: ScopePart;
  items: Item[];
  hidden?: string[];
  why?: string;
  ticked: string[];
  optional?: string;
  onChange: (ids: string[]) => void;
}) {
  const [cleared, setCleared] = useState(false);
  const shown = cleared ? [] : ticked.filter((id) => items.some((i) => i.id === id));
  const every = optional ? !shown.length : shown.length === items.length;
  const choose = (ids: string[]) => {
    setCleared(false);
    onChange(items.map((i) => i.id).filter((id) => ids.includes(id)));
  };
  const toggle = (id: string) => {
    if (!shown.includes(id)) return choose([...shown, id]);
    if (shown.length === 1 && !optional) return setCleared(true);
    choose(shown.filter((x) => x !== id));
  };
  const matching = items.filter((i) => matches(query, i.name, i.hint));
  if (query && !matching.length) return null;
  return (
    <Box component="section" aria-labelledby={`scope-part-${part}`} sx={{ mb: 0.5 }}>
      <PartHead part={part} note={every ? `All ${items.length}` : `${shown.length} of ${items.length}`} expanded={expanded} onToggle={onToggle}>
        {optional ? (
          <Tooltip title={optional} placement="top">
            <Box component="button" type="button" sx={quickSx} aria-pressed={every} onClick={() => choose([])}>
              All
            </Box>
          </Tooltip>
        ) : (
          <>
            <Box component="button" type="button" sx={quickSx} disabled={every} onClick={() => choose(items.map((i) => i.id))}>
              All
            </Box>
            <Box component="button" type="button" sx={quickSx} disabled={!shown.length} onClick={() => setCleared(true)}>
              None
            </Box>
          </>
        )}
      </PartHead>
      {expanded ? (
        <Box id={`scope-part-${part}-options`} sx={{ pl: 2.5 }}>
          {cleared ? (
            <Box component="p" sx={{ m: 0, px: 1, pb: 0.5, fontSize: 12, color: "warning.main" }}>
              Tick at least one. Until then the page stays as it is.
            </Box>
          ) : null}
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
            {matching.map((item, i) => {
              const on = shown.includes(item.id);
              /* A group's name heads its first option. */
              const head = item.group !== undefined && item.group !== matching[i - 1]?.group ? item.group : null;
              return (
                <Fragment key={item.id}>
                  {head ? (
                    <Box component="li" role="presentation" sx={{ px: 1, pt: 1, pb: 0.25, fontSize: 11.5, fontWeight: 600, color: "text.disabled" }}>
                      {head}
                    </Box>
                  ) : null}
                  <Box component="li" sx={rowSx}>
                    <Box component="button" type="button" role="checkbox" aria-checked={on} onClick={() => toggle(item.id)} sx={rowButtonSx}>
                      {on ? (
                        <CheckBoxRoundedIcon aria-hidden sx={{ fontSize: 18, flex: "none", color: "primary.main" }} />
                      ) : (
                        <CheckBoxOutlineBlankRoundedIcon aria-hidden sx={{ fontSize: 18, flex: "none", color: "text.disabled" }} />
                      )}
                      <Option name={item.name} hint={item.hint} />
                    </Box>
                    {/* A shortcut for ticking just this one, which None then a tick also does, so it's left out of the keyboard's way. */}
                    <Box
                      component="button"
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      className="only"
                      sx={[quickSx, { flex: "none", mr: 0.5 }]}
                      onClick={() => choose([item.id])}
                    >
                      Only
                    </Box>
                  </Box>
                </Fragment>
              );
            })}
          </Box>
          {query ? null : <Hidden names={hidden} part={part} why={why} />}
        </Box>
      ) : null}
    </Box>
  );
}

/*
 * The initiative part: one choice, of everything, what's part of any
 * initiative, what's part of none, or one initiative. The first three are
 * quick choices in its heading, since they span every initiative rather
 * than being one.
 */
const SPANS: { id: string | null; label: string; hint: string }[] = [
  { id: null, label: "All", hint: "Everything, including what's in no initiative" },
  { id: ANY_INITIATIVE, label: "In any", hint: "Only what at least one initiative includes" },
  { id: NO_INITIATIVE, label: "In none", hint: "Only what no initiative includes" },
];

function InitiativePart({
  query,
  expanded,
  onToggle,
  scope,
  items,
  hidden,
  why,
  onChange,
}: SectionProps & {
  scope: Scope;
  items: { id: string; name: string; hint?: string }[];
  hidden: string[];
  why: string;
  onChange: (id: string | null) => void;
}) {
  const matching = items.filter((i) => matches(query, i.name, i.hint));
  if (query && !matching.length) return null;
  const now =
    scope.initiative === null
      ? "All"
      : scope.initiative === ANY_INITIATIVE
        ? "In any"
        : scope.initiative === NO_INITIATIVE
          ? "In none"
          : (items.find((i) => i.id === scope.initiative)?.name ?? scope.initiative);
  return (
    <Box component="section" aria-labelledby="scope-part-initiative" sx={{ mb: 0.5 }}>
      <PartHead part="initiative" note={now} expanded={expanded} onToggle={onToggle}>
        {SPANS.map((s) => (
          <Tooltip key={s.label} title={s.hint} placement="top">
            <Box component="button" type="button" sx={quickSx} aria-pressed={s.id === scope.initiative} onClick={() => onChange(s.id)}>
              {s.label}
            </Box>
          </Tooltip>
        ))}
      </PartHead>
      {expanded ? (
        <Box id="scope-part-initiative-options" sx={{ pl: 2.5 }}>
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
            {matching.map((i) => {
              const on = i.id === scope.initiative;
              return (
                <Box component="li" key={i.id} sx={rowSx}>
                  <Box component="button" type="button" role="radio" aria-checked={on} onClick={() => onChange(on ? null : i.id)} sx={rowButtonSx}>
                    <Radio on={on} />
                    <Option name={i.name} hint={i.hint ?? "Initiative"} />
                  </Box>
                </Box>
              );
            })}
          </Box>
          {query ? null : <Hidden names={hidden} part="initiative" why={why} />}
        </Box>
      ) : null}
    </Box>
  );
}

/* ——— Styles ——— */

/* A small text button: a part's quick choices, and an option's Only. A quick choice that's a state, not an action, is tinted while it's on. */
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

/* A part's heading as the button that folds it. */
const partToggleSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 0.75,
  flex: 1,
  minWidth: 0,
  px: 0.5,
  py: 1,
  border: 0,
  bgcolor: "transparent",
  font: "inherit",
  textAlign: "left",
  cursor: "pointer",
  borderRadius: "6px",
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: -2 },
};

/* An option's row: the option, then its Only, which shows when the row is pointed at or focused. */
const rowSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  borderRadius: "6px",
  "&:hover": { bgcolor: "action.hover" },
  "& .only": { visibility: "hidden" },
  "&:hover .only, &:focus-within .only": { visibility: "visible" },
};

const rowButtonSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 1,
  flex: 1,
  minWidth: 0,
  px: 1,
  py: 0.75,
  border: 0,
  bgcolor: "transparent",
  color: "text.primary",
  font: "inherit",
  textAlign: "left",
  cursor: "pointer",
  borderRadius: "6px",
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: -2 },
};

const searchSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 0.75,
  mt: 1.5,
  px: 1.25,
  py: 0.75,
  border: 1,
  borderColor: "surface.borderStrong",
  borderRadius: "8px",
  "&:focus-within": { borderColor: "primary.main" },
};

/* How many parts of the scope are on, as a small badge. */
const countSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "none",
  minWidth: 18,
  height: 18,
  px: "5px",
  boxSizing: "border-box",
  borderRadius: "9px",
  bgcolor: "primary.main",
  color: "primary.contrastText",
  fontSize: 11,
  fontWeight: 700,
  lineHeight: 1,
  fontVariantNumeric: "tabular-nums",
  /* A new count, keyed afresh, pops so a change to the scope is noticed. */
  animation: "scope-count-pop 320ms ease-out",
  "@keyframes scope-count-pop": { "0%": { transform: "scale(0.6)" }, "60%": { transform: "scale(1.2)" }, "100%": { transform: "scale(1)" } },
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
};

/* The scope in the top bar: muted with nothing in scope, lit in the accent with its count while something is, faded where the page doesn't follow it. */
const scopeButtonSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  p: { xs: 1.25, sm: 0.75 },
  border: 0,
  borderRadius: "6px",
  bgcolor: "transparent",
  color: "text.secondary",
  font: "inherit",
  cursor: "pointer",
  transition: "background-color 120ms, color 120ms",
  "&:hover, [data-out] > &": { color: "primary.main", bgcolor: "surface.accentSoft" },
  "[data-on] > &": { color: "primary.main", bgcolor: "surface.accentSoft", pr: { xs: 1, sm: 0.625 } },
  "[data-unscoped] > &": { color: "text.secondary", bgcolor: "transparent", "& > span": { bgcolor: "text.disabled" } },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main" },
};

/*
 * The list the scope drops under it, at its right edge, coming in with a
 * short fade and drop. A strip above it bridges the gap to the button, so
 * the pointer crossing it doesn't leave.
 */
const dropSx: SystemStyleObject<Theme> = {
  position: "absolute",
  top: "calc(100% + 8px)",
  right: 0,
  zIndex: 20,
  width: 280,
  maxWidth: "calc(100vw - 24px)",
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
  boxShadow: (t) => `0 8px 28px color-mix(in srgb, ${t.vars.palette.text.primary} 16%, transparent)`,
  cursor: "pointer",
  opacity: 0,
  visibility: "hidden",
  transform: "translateY(-4px)",
  transformOrigin: "top right",
  transition: "opacity 140ms ease-out, transform 140ms ease-out, visibility 0s 140ms",
  "&::before": { content: '""', position: "absolute", left: 0, right: 0, top: -9, height: 9 },
  "[data-out] > &": { opacity: 1, visibility: "visible", transform: "none", transition: "opacity 140ms ease-out, transform 140ms ease-out, visibility 0s" },
  "&:hover": { borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 45%, transparent)` },
  "@media (prefers-reduced-motion: reduce)": { transition: "none", "[data-out] > &": { transition: "none" } },
};

/*
 * The line under the top bar while something's in scope: chrome, not page.
 * It takes the top bar's surface, so it joins it and the side nav in framing
 * the page, with a stripe of the accent at its left edge and a wash of it
 * fading out to the right, and casts a soft shadow onto the page under it.
 * Where the page doesn't follow the scope, stripe and wash go grey.
 */
const noticeSx: SystemStyleObject<Theme> = {
  position: "relative",
  zIndex: 1,
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  columnGap: 0.75,
  rowGap: 0.5,
  minHeight: 42,
  px: { xs: 1.5, sm: 2.5 },
  py: 0.625,
  bgcolor: "background.paper",
  backgroundImage: (t) => `linear-gradient(90deg, color-mix(in srgb, ${t.vars.palette.primary.main} 10%, transparent), transparent 55%)`,
  borderBottom: 1,
  borderColor: "divider",
  boxShadow: "0 8px 18px -12px rgb(0 0 0 / 0.55)",
  fontSize: 12.5,
  "& a": { color: "primary.main", fontWeight: 600, textDecoration: "none", "&:hover": { textDecoration: "underline" } },
  "&::before": { content: '""', position: "absolute", left: 0, top: 0, bottom: 0, width: 3, bgcolor: "primary.main" },
  "&[data-unscoped]": { backgroundImage: "none" },
  "&[data-unscoped]::before": { bgcolor: "text.disabled" },
  animation: "scope-notice-in 180ms ease-out",
  "@keyframes scope-notice-in": { from: { opacity: 0, transform: "translateY(-4px)" }, to: { opacity: 1, transform: "none" } },
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
};

const noticeLabelSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.625,
  mr: 0.25,
  color: "text.primary",
  fontWeight: 600,
  whiteSpace: "nowrap",
  "& svg": { color: "primary.main" },
  "[data-unscoped] > & svg": { color: "text.disabled" },
};

const noticeChipsSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexWrap: "wrap",
  gap: 0.5,
  m: 0,
  p: 0,
  listStyle: "none",
  "[data-unscoped] > &": { opacity: 0.45 },
};

/* A chip in the line under the top bar, lit as a list's active filter is. */
const litChipSx: SystemStyleObject<Theme> = {
  height: 26,
  pl: 1,
  borderRadius: "6px",
  border: 1,
  borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 35%, transparent)`,
  color: "text.primary",
  "& button": { width: 18, height: 18, borderRadius: "4px", mr: 0.375 },
};

/* Edit and Clear all: quiet until pointed at. */
const noticeActionSx: SystemStyleObject<Theme> = {
  px: 0.75,
  py: 0.375,
  border: 0,
  borderRadius: "5px",
  bgcolor: "transparent",
  color: "text.secondary",
  font: "inherit",
  fontSize: 12.5,
  fontWeight: 550,
  cursor: "pointer",
  transition: "color 120ms, background-color 120ms",
  "&:hover": { color: "primary.main", bgcolor: "surface.accentSoft" },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main" },
};

/* A thing in scope, as a line of the scope's list. */
const lineSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 0.75,
  py: 0.375,
  color: "text.primary",
  fontSize: 12.5,
  fontWeight: 600,
};

/* What's in scope, at the top of the panel, one chip apiece, scrolling past a few rows so the options stay in view. */
const summarySx: SystemStyleObject<Theme> = {
  display: "flex",
  flexWrap: "wrap",
  gap: 0.5,
  m: 0,
  mt: 0.75,
  p: 0,
  listStyle: "none",
  maxHeight: 112,
  overflowY: "auto",
};

/* A thing in scope, in the panel's summary, cut short past a set width so every chip is near one size. */
const summaryChipSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  maxWidth: 168,
  height: 24,
  pl: 0.75,
  borderRadius: "12px",
  bgcolor: "surface.accentSoft",
  fontSize: 12,
  fontWeight: 600,
};

/* A ×, taking a part out of the scope. */
const offSx: SystemStyleObject<Theme> = {
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  width: 20,
  height: 20,
  mr: 0.25,
  p: 0,
  border: 0,
  borderRadius: "50%",
  bgcolor: "transparent",
  color: "text.secondary",
  cursor: "pointer",
  "&:hover": { color: "text.primary", bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 8%, transparent)` },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main" },
};

const textButtonSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.5,
  px: 0.75,
  py: 0.25,
  border: 0,
  borderRadius: "5px",
  bgcolor: "transparent",
  color: "primary.main",
  font: "inherit",
  fontSize: 12.5,
  fontWeight: 600,
  cursor: "pointer",
  "&:hover": { bgcolor: "surface.accentSoft" },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main" },
};
