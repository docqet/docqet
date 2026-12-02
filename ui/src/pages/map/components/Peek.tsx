import { useEffect, type ReactNode, type Ref } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import FilterListRoundedIcon from "@mui/icons-material/FilterListRounded";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import { ConceptIcon } from "../../../components/Concepts";
import { Maturity } from "../../../components/maturity/Maturity";
import { AreaIcon } from "../../../components/names";
import { ProblemRows } from "../../../components/Problems";
import { PersonaAvatar, PersonaIcon, personaNameAndRole } from "../../../components/Personas";
import { ReadinessMark } from "../../../components/Readiness";
import { docHref, type DocKind } from "../../../routes";
import { InlineMarkdown } from "../../../components/markdown/Markdown";
import { ExposureMark, GapRiskMark, RiskScore } from "../../../components/risk/RiskScore";
import { StabilityTrack } from "../../../components/stability/StabilityTrack";
import { DRAFT, STABILITY, levelColor, type StabilityMarkLevel } from "../../../components/stability/stability";
import { DetailsPopover } from "../../../components/popovers/DetailsPopover";
import { StabilityDetails } from "../../../components/popovers/StabilityDetails";
import { STEPS_TAB, StepRows, stepCount } from "../../../components/steps/Steps";
import { Term } from "../../../components/term/Term";
import { areaCapabilities, find, type DocqetState, type Gap, type Pick, type Problem, type Readiness, type RiskAcross, isExposed } from "../../../state";
import { gapsAcross } from "../../../model";
import { panelSx } from "./Canvas";
import { DocLink, KindIcon } from "../../../components/indexParts";
import { KINDS, docOf, endsOf, filterable, type MapKind, type MapPick } from "../kinds";
import { COLORINGS, type Coloring } from "./coloring";

/* Each kind's icon and name, as the peek and the map's filter bar say them. */
export const PICK_KINDS: Record<Pick["kind"], { one: string; icon: (size: number) => ReactNode }> = {
  area: { one: "Area", icon: (size) => <AreaIcon size={size} /> },
  feature: { one: "Feature", icon: (size) => <WidgetsOutlinedIcon sx={{ fontSize: size, color: "secondary.main" }} /> },
  capability: { one: "Capability", icon: (size) => <BoltOutlinedIcon sx={{ fontSize: size, color: "primary.main" }} /> },
  concept: { one: "Concept", icon: (size) => <ConceptIcon size={size} /> },
  persona: { one: "Persona", icon: (size) => <PersonaIcon size={size} /> },
};

/* How many of a persona's problems, and of anything's steps, the peek lists before linking to the rest on their page. */
const PEEK_PROBLEMS = 4;
const PEEK_STEPS = 3;

/* A figure in the peek: what it counts, how many, and the tab of its page that lists them. */
type Figure = { label: string; value: ReactNode; tab: string };

/*
 * What the peek says about one thing: where it stands, three figures, and
 * the steps that would make it more ready, most first: `readiness`, whose
 * maturity, as `mark` draws it, and exposure stand beside it. A concept has
 * no readiness, so it has the gaps that say a rule about it doesn't hold yet
 * instead, riskiest first: `risk`.
 */
type Summary = {
  name: string;
  picture?: ReactNode;
  role?: string | null;
  where?: string;
  mark: ReactNode;
  figures: Figure[];
  readiness?: Readiness;
  risk?: RiskAcross<Gap>;
  /* A persona's problems: why what serves them is built. */
  problems?: Problem[];
  /* For a kind the peek has nothing more on, such as a rule: what's at the other end of each of its relationships, by ID. */
  relations?: { label: string; kind: MapKind; ids: string[] }[];
};

/* How many of what's at the other end of a relationship the peek lists before saying how many more. */
const PEEK_RELATED = 5;

/* What the peek says about a kind it has nothing more on: its name, and what it relates to on the map. */
function summarizeOther(state: DocqetState, at: MapPick): Summary | null {
  const d = docOf(state, at);
  if (!d) return null;
  return {
    name: d.name,
    mark: null,
    figures: [],
    relations: KINDS[at.kind].relationships.map((r) => ({ label: r.label, kind: r.target, ids: endsOf(state, at, r) })),
  };
}

const capabilitiesOf = (state: DocqetState, ids: string[]) => ids.flatMap((id) => find(state.capabilities, id) ?? []);

function summarize(state: DocqetState, at: Pick): Summary | null {
  if (at.kind === "capability") {
    const c = find(state.capabilities, at.id);
    if (!c) return null;
    /* What it follows, the rules and the constraints, as its Rules tab lists them. */
    const rules = c.rules.filter((id) => find(state.rules, id));
    const constraints = c.constraints.filter((id) => find(state.constraints, id));
    const follows = rules.length + constraints.length;
    const held = rules.filter((id) => c.ruleStandings[id] !== "gap").length + constraints.filter((id) => c.constraintStandings[id] !== "gap").length;
    return {
      name: c.name,
      mark: <LevelStanding level={c.stability ?? DRAFT.id} of={c.name} />,
      figures: [
        { label: "Steps", value: stepCount(c.readiness), tab: "steps" },
        { label: "Rules held", value: follows ? `${held} / ${follows}` : 0, tab: "rules" },
        { label: "Personas served", value: c.personas.filter((id) => find(state.personas, id)).length, tab: "about" },
      ],
      readiness: c.readiness,
    };
  }
  if (at.kind === "feature") {
    const f = find(state.features, at.id);
    if (!f) return null;
    const capabilities = capabilitiesOf(state, f.capabilities);
    return {
      name: f.name,
      mark: <Maturity value={f.maturity} of="none of its capabilities has a level" spread={capabilities.map((c) => c.stability)} />,
      figures: [
        { label: "Capabilities", value: capabilities.length, tab: "capabilities" },
        { label: "Steps", value: stepCount(f.readiness), tab: "steps" },
        { label: "Personas served", value: new Set(capabilities.flatMap((c) => c.personas)).size, tab: "personas" },
      ],
      readiness: f.readiness,
    };
  }
  if (at.kind === "area") {
    const d = find(state.areas, at.id);
    if (!d) return null;
    const capabilities = areaCapabilities(state, d);
    return {
      name: d.name,
      mark: (
        <Maturity
          value={d.maturity}
          subject="area"
          of="none of its features has a level"
          count={d.features.length}
          spread={d.features.map((id) => find(state.features, id)?.band ?? null)}
        />
      ),
      figures: [
        { label: "Features", value: d.features.length, tab: "features" },
        { label: "Capabilities", value: capabilities.length, tab: "features" },
        { label: "Steps", value: stepCount(d.readiness), tab: "steps" },
      ],
      readiness: d.readiness,
    };
  }
  if (at.kind === "concept") {
    const c = find(state.concepts, at.id);
    if (!c) return null;
    const rules = c.rules.flatMap((id) => find(state.rules, id) ?? []);
    return {
      name: c.name,
      mark: null,
      figures: [
        { label: "Capabilities", value: c.capabilities.filter((id) => find(state.capabilities, id)).length, tab: "used" },
        { label: "Rules", value: rules.length, tab: "rules" },
        { label: "Rules not held", value: rules.filter((r) => r.gaps.length).length, tab: "rules" },
      ],
      /* A concept has no gaps of its own: those it shows say a rule about it doesn't hold yet, each scored anywhere. */
      risk: gapsAcross([...new Map(rules.flatMap((r) => r.gaps.flatMap((id) => find(state.gaps, id) ?? [])).map((g) => [g.id, g])).values()]),
    };
  }
  const p = find(state.personas, at.id);
  if (!p) return null;
  const capabilities = capabilitiesOf(state, p.capabilities);
  const { name, role } = personaNameAndRole(p);
  return {
    name,
    role,
    picture: <PersonaAvatar persona={p} size={40} />,
    problems: p.problems.flatMap((id) => find(state.problems, id) ?? []),
    mark: <Maturity value={p.maturity} subject="persona" of="nothing that serves them has a level" spread={capabilities.map((c) => c.stability)} />,
    figures: [
      { label: "Capabilities", value: capabilities.length, tab: "serves" },
      { label: "Features", value: p.features.length, tab: "serves" },
      { label: "Steps", value: stepCount(p.readiness), tab: "steps" },
    ],
    readiness: p.readiness,
  };
}

/*
 * A slim panel at the right of the map, for whatever was clicked on it: a
 * glance at what it is, not all of it. The same for every kind, and
 * whatever the map is colored by: its kind, name, where it stands (its
 * readiness, maturity and exposure, the map's coloring picked out), its one
 * sentence, three figures,
 * each linking to where its page lists them, a persona's problems, which say
 * why what serves them is built, the three steps that would make it most
 * ready (a concept's three riskiest gaps instead), and the
 * way to its page, where the rest is. It can filter the map to itself. Esc or
 * its close button closes it. On a phone, it's a sheet across the bottom of
 * the map instead, which `ref` lets the map keep what it shows above.
 */
export default function Peek({
  state,
  at,
  onClose,
  filtering,
  onFilter,
  coloring,
  onColoring,
  ref,
}: {
  state: DocqetState;
  at: MapPick;
  onClose: () => void;
  /* Whether the map is filtered to it, and filtering to it or not, where the map can be filtered. */
  filtering?: boolean;
  onFilter?: () => void;
  /* What the map's cards are colored by, picked out where it stands, and coloring them by another. */
  coloring: Coloring;
  onColoring: (coloring: Coloring) => void;
  ref?: Ref<HTMLElement>;
}) {
  /* Esc closes it, unless it's closing a popover or clearing the search. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (e.target as HTMLElement).closest?.(".search, .MuiPopover-root, .MuiDialog-root")) return;
      if (e.target instanceof HTMLInputElement && e.target.value) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const s = filterable(at) ? summarize(state, at) : summarizeOther(state, at);
  if (!s) return null;
  const doc = docOf(state, at);
  const kind = filterable(at) ? PICK_KINDS[at.kind] : { one: KINDS[at.kind].one, icon: (size: number) => <KindIcon kind={at.kind} size={size} /> };
  const page = (tab?: string) => docHref(at.kind as DocKind, at.id, tab);
  const risk = s.risk;
  const riskiest = risk?.items.slice(0, 3) ?? [];
  const readiness = s.readiness;
  const problems = s.problems ?? [];
  const someProblems = problems.slice(0, PEEK_PROBLEMS);

  return (
    <Box component="aside" ref={ref} sx={[panelSx, peekSx]} data-no-pan aria-label={`${kind.one}: ${s.name}`}>
      <Box component="header" sx={{ display: "flex", alignItems: "center", gap: 0.75, fontSize: 12.5, fontWeight: 600, color: "text.secondary" }}>
        {kind.icon(15)}
        <Term id={at.kind}>{kind.one}</Term>
        {s.where ? (
          <Box component="span" sx={{ color: "text.disabled" }}>
            in {s.where}
          </Box>
        ) : null}
        <Box component="button" type="button" sx={closeSx} onClick={onClose} aria-label="Close">
          <CloseRoundedIcon sx={{ fontSize: 18 }} />
        </Box>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: "-4px" }}>
        {s.picture}
        <div>
          <Box component="h2" sx={{ fontSize: 19, fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.01em", overflowWrap: "anywhere" }}>
            {s.name}
          </Box>
          {s.role ? <Box sx={{ mt: "2px", fontSize: 13, color: "text.secondary" }}>{s.role}</Box> : null}
        </div>
      </Box>
      {readiness ? (
        <Standing
          coloring={coloring}
          onColoring={onColoring}
          labels={at.kind === "capability" ? { stability: "Stability" } : undefined}
          marks={{
            readiness: <ReadinessMark readiness={readiness} of={`Readiness ${at.kind === "persona" ? "for" : "of"} ${s.name}`} inButton />,
            stability: s.mark,
            risk: isExposed(readiness.exposure, readiness.gaps, readiness.decisions) ? (
              <ExposureMark exposure={readiness.exposure} risk={readiness.gaps} decisions={readiness.decisions} of={s.name} named inButton />
            ) : (
              <Box component="span" sx={{ color: "text.disabled" }}>
                {readiness.percent === null ? "Nothing started" : "Not exposed"}
              </Box>
            ),
          }}
        />
      ) : null}
      {doc?.description ? (
        <Box component="p" sx={{ color: "text.secondary", lineHeight: 1.5 }}>
          <InlineMarkdown text={doc.description} />
        </Box>
      ) : null}

      {s.figures.length ? (
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 0.75 }}>
          {s.figures.map((f) => (
            <Box key={f.label} component="a" sx={figureSx} href={page(f.tab)}>
              <Box component="span" sx={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>
                {f.value}
              </Box>
              <Box component="span" sx={{ fontSize: 11.5, lineHeight: 1.3, color: "text.secondary" }}>
                {f.label}
              </Box>
            </Box>
          ))}
        </Box>
      ) : null}

      {s.relations?.map((r) => (
        <section key={r.label}>
          <Box component="h3" sx={{ mb: 0.5, typography: "overline", color: "text.disabled" }}>
            {r.label} · {r.ids.length}
          </Box>
          {r.ids.length ? (
            <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
              {r.ids.slice(0, PEEK_RELATED).map((id) => (
                <li key={id}>
                  <DocLink kind={r.kind} id={id} name={docOf(state, { kind: r.kind, id })?.name ?? id} sx={{ fontSize: 13 }} />
                </li>
              ))}
            </Box>
          ) : (
            <Box sx={{ fontSize: 13, color: "text.disabled" }}>None</Box>
          )}
          {r.ids.length > PEEK_RELATED ? (
            <Box sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>and {r.ids.length - PEEK_RELATED} more on its page</Box>
          ) : null}
        </section>
      ))}

      {someProblems.length ? (
        <section>
          <Box component="h3" sx={{ mb: 0.25, typography: "overline", color: "text.disabled" }}>
            Their <Term id="problem">problems</Term>
          </Box>
          <Box sx={{ "& > ul": { mb: 0 } }}>
            <ProblemRows problems={someProblems} bare />
          </Box>
          {problems.length > someProblems.length ? (
            <Box component="a" sx={[linkSx, { display: "inline-block", mt: 0.75, fontSize: 12.5 }]} href={page("problems")}>
              All {problems.length} problems
            </Box>
          ) : null}
        </section>
      ) : null}

      {readiness ? (
        <section>
          <Box component="h3" sx={{ mb: 0.25, typography: "overline", color: "text.disabled" }}>
            Biggest <Term id="step">steps</Term>
          </Box>
          <StepRows state={state} readiness={readiness} forRef={`${at.kind}:${at.id}`} here={doc} limit={PEEK_STEPS} />
          {stepCount(readiness) > PEEK_STEPS ? (
            <Box component="a" sx={[linkSx, { display: "inline-block", mt: 0.75, fontSize: 12.5 }]} href={page(STEPS_TAB)}>
              See all steps
            </Box>
          ) : null}
        </section>
      ) : null}

      {risk && riskiest.length ? (
        <section>
          <Box component="h3" sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 0.75, typography: "overline", color: "text.disabled" }}>
            Riskiest <Term id="gap">gaps</Term>
            <Box component="span" sx={{ display: "inline-flex", letterSpacing: 0, textTransform: "none" }}>
              <RiskScore risk={risk} of={s.name} />
            </Box>
          </Box>
          <Box component="ul" sx={{ display: "flex", flexDirection: "column" }}>
            {riskiest.map(({ item: g, risk: r, on }) => (
              <li key={g.id}>
                <Box component="a" sx={gapSx} href={docHref("gap", g.id)}>
                  {/* Each gap's risk the same width, so the names line up. */}
                  <Box component="span" sx={{ flex: "none", display: "flex", alignItems: "center", minWidth: 46, height: 19 }}>
                    <GapRiskMark risk={r} on={on} inButton />
                  </Box>
                  <Box
                    component="span"
                    sx={{ fontSize: 13, lineHeight: 1.45, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}
                  >
                    <InlineMarkdown text={g.name} />
                  </Box>
                </Box>
              </li>
            ))}
          </Box>
          {risk.items.length > riskiest.length ? (
            <Box component="a" sx={[linkSx, { display: "inline-block", mt: 0.5, fontSize: 12.5 }]} href={page("rules")}>
              All {risk.items.length} gaps
            </Box>
          ) : null}
        </section>
      ) : null}

      <Box component="footer" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1, pt: 0.5 }}>
        <Box component="a" sx={openSx} href={page()}>
          Open page
          <ArrowForwardRoundedIcon sx={{ fontSize: 17 }} />
        </Box>
        {filterable(at) && onFilter ? (
          <Box component="button" type="button" sx={filterButtonSx} aria-pressed={filtering} onClick={onFilter}>
            <FilterListRoundedIcon sx={{ fontSize: 15 }} />
            {filtering ? "Stop filtering to this" : "Filter the map to this"}
          </Box>
        ) : null}
      </Box>
    </Box>
  );
}

/*
 * Where it stands, the same whatever the map is colored by: its readiness,
 * and the maturity and exposure it's worked out from, side by side, so
 * whether it's early or at risk reads at a glance. What the cards are
 * colored by is picked out, so the peek reads with the canvas; each of the
 * others colors them by itself.
 */
function Standing({
  coloring,
  onColoring,
  marks,
  labels,
}: {
  coloring: Coloring;
  onColoring: (coloring: Coloring) => void;
  marks: Record<Coloring, ReactNode>;
  /* A cell's own name where it isn't the coloring's: a capability's maturity is its stability level, so it's called that. */
  labels?: Partial<Record<Coloring, string>>;
}) {
  return (
    /* Each column as wide as its longest word at least, such as "Experimental", the others giving up the room, so none spills out of its cell. */
    <Box role="group" aria-label="Where it stands" sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(min-content, 1fr))", gap: 0.75 }}>
      {COLORINGS.map((l) => {
        const label = labels?.[l.id] ?? l.label;
        return (
          <Box
            key={l.id}
            component="button"
            type="button"
            sx={standingSx}
            aria-pressed={coloring === l.id}
            aria-label={coloring === l.id ? `${label}: the map is colored by it` : `Color the map by ${l.label.toLowerCase()}`}
            onClick={() => onColoring(l.id)}
          >
            <Box component="span" sx={{ fontSize: 11.5, lineHeight: 1.3, fontWeight: 500, color: "text.secondary" }}>
              {label}
            </Box>
            <Box component="span" sx={{ display: "flex", alignItems: "center", alignSelf: "stretch", minWidth: 0, minHeight: 24, "& > *": { minWidth: 0 } }}>
              {marks[l.id]}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/*
 * A capability's level where it stands, laid out as a feature's maturity is
 * beside it, with its Track for the ring: the Track and the level's name,
 * then how stable it is, in a word, under it, all in the level's color. Its
 * popover says what the level means.
 */
function LevelStanding({ level, of }: { level: StabilityMarkLevel; of: string }) {
  const { name, stability } = level === DRAFT.id ? DRAFT : STABILITY[level];
  return (
    <DetailsPopover hoverOnly title={<StabilityDetails level={level} feature={of} />}>
      <Box
        component="span"
        role="img"
        aria-label={`${name} stability: ${stability}`}
        className="explore-level"
        sx={[{ display: "inline-flex", alignItems: "center", gap: 1, fontSize: 13.5, cursor: "help" }, levelColor(level)]}
      >
        {/* Wraps its name under the Track when the cell is too narrow for both, as the stability word wraps under them. */}
        <Box
          component="span"
          sx={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", columnGap: 0.75, rowGap: "2px", minWidth: 0, fontWeight: 600 }}
        >
          <StabilityTrack level={level} />
          {name}
        </Box>
        <strong>{stability}</strong>
      </Box>
    </DetailsPopover>
  );
}

/*
 * One of where it stands, laid out as the figures under it are. Its mark
 * wraps its band's name under the ring or pie when the cell is too narrow
 * for both.
 */
const standingSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "4px",
  p: "7px 9px 8px",
  font: "inherit",
  textAlign: "left",
  color: "inherit",
  bgcolor: "transparent",
  border: 1,
  borderColor: "divider",
  borderRadius: "7px",
  cursor: "pointer",
  "& :is(.explore-level, .exposure-named, .readiness)": {
    flex: "0 1 auto",
    flexWrap: "wrap",
    rowGap: "2px",
    columnGap: 0.75,
    fontSize: 13,
    whiteSpace: "normal",
  },
  "&:hover": { borderColor: "surface.borderStrong" },
  "&[aria-pressed=true]": { borderColor: "primary.main", bgcolor: "surface.accentSoft", cursor: "default" },
};

/* A link, or a button that looks like one, for what acts inside the page, in the concepts' teal. */
export const linkSx: SystemStyleObject<Theme> = {
  font: "inherit",
  color: "concept.main",
  bgcolor: "transparent",
  border: 0,
  p: 0,
  cursor: "pointer",
  textDecoration: "underline",
  textDecorationColor: (t) => `color-mix(in srgb, ${t.vars.palette.concept.main} 40%, transparent)`,
  textUnderlineOffset: "2px",
  "&:hover": { textDecorationColor: "currentColor" },
};

/*
 * At the right of the map, above the zoom controls, its height its content's.
 * On a phone, a sheet across the map's bottom, over the zoom controls, as
 * tall as its content up to a little over half the map.
 */
/* How much of the canvas's right edge the peek covers, with the room around it: its width, and 12px either side. On a phone it's a sheet across the bottom instead. */
export const PEEK_ROOM = 340 + 24;

const peekSx: SystemStyleObject<Theme> = {
  position: "absolute",
  zIndex: 5,
  display: "flex",
  flexDirection: "column",
  gap: 1.5,
  p: "12px 16px 16px",
  overflowY: "auto",
  bgcolor: "background.paper",
  top: { xs: "auto", sm: 12 },
  right: { xs: 0, sm: 12 },
  bottom: { xs: 0, sm: "auto" },
  left: { xs: 0, sm: "auto" },
  width: { xs: "auto", sm: 340 },
  maxWidth: { sm: "calc(100% - 24px)" },
  maxHeight: { xs: "55%", sm: "calc(100% - 24px)" },
  borderRadius: { xs: "14px 14px 0 0", sm: "8px" },
  borderWidth: { xs: "1px 0 0", sm: "1px" },
};

const closeSx: SystemStyleObject<Theme> = {
  display: "inline-grid",
  placeItems: "center",
  width: 28,
  height: 28,
  ml: "auto",
  mr: -1,
  p: 0,
  color: "text.secondary",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "5px",
  cursor: "pointer",
  "&:hover": { color: "text.primary", bgcolor: "surface.accentSoft" },
};

/* One of the three figures, linking to where its page lists them. */
const figureSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  p: "8px 10px",
  border: 1,
  borderColor: "divider",
  borderRadius: "7px",
  color: "inherit",
  textDecoration: "none",
  "&:hover": { borderColor: "primary.main", bgcolor: "surface.accentSoft" },
};

/* A gap's row, lit while hovered, reaching into the panel's padding. */
const gapSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "flex-start",
  gap: 1.25,
  p: "7px 8px",
  mx: -1,
  borderRadius: "6px",
  color: "inherit",
  textDecoration: "none",
  "&:hover": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 4%, transparent)` },
};

/* The way to its page, the panel's one filled button. */
const openSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.75,
  height: 34,
  px: 1.75,
  fontWeight: 600,
  color: "background.paper",
  bgcolor: "primary.main",
  borderRadius: "7px",
  textDecoration: "none",
  "&:hover": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 86%, ${t.vars.palette.text.primary})` },
};

const filterButtonSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  p: "4px 6px",
  font: "inherit",
  fontSize: 12.5,
  color: "text.secondary",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "5px",
  cursor: "pointer",
  "&:hover": { color: "text.primary", bgcolor: "surface.accentSoft" },
  "&[aria-pressed=true]": { color: "primary.main" },
};
