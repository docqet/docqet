// docqet:implements capability:peek-at-a-related-doc capability:view-the-map
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";
import { DocLink, KindIcon } from "../indexParts";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { personaNameAndRole } from "../Personas";
import { ProblemRows } from "../Problems";
import { ReadinessMark } from "../Readiness";
import { ExposureMark, GapRiskMark, RiskScore } from "../risk/RiskScore";
import { StabilityTrack } from "../stability/StabilityTrack";
import { DRAFT, STABILITY, levelColor, type StabilityMarkLevel } from "../stability/stability";
import { DetailsPopover } from "../popovers/DetailsPopover";
import { StabilityDetails } from "../popovers/StabilityDetails";
import { STEPS_TAB, StepRows, stepCount } from "../steps/Steps";
import { Term } from "../term/Term";
import { docHref, type PeekAt } from "../../routes";
import { find, isExposed, type DocqetState } from "../../state";
import { COLORINGS, type Coloring } from "../../pages/map/components/coloring";
import { PEEK_KINDS, peekDoc, relationTo, type PeekCell, type PeekList, type Summary } from "./summary";

/*
 * The peek's content, the same wherever it opens, on the map, a doc's map or
 * over a doc's page: a glance at what something is, how it relates to the
 * page, where it stands, and what's next, never all of it. Its header and
 * its way out are its frame's. Everything in it that leads to the doc's own
 * page, such as a figure, is marked `data-navigate`, so it goes there; any
 * other doc it names is a link the frame can peek at.
 */

/* How many of a persona's problems, of anything's steps or gaps, and of what it's related to, the peek lists before linking to the rest on its page. */
const PEEK_PROBLEMS = 4;
const PEEK_STEPS = 3;
const PEEK_GAPS = 3;
const PEEK_RELATED = 5;

/* A doc's name as a list in the peek shows it: plain, and a persona's without their role. */
function nameOf(state: DocqetState, at: PeekAt): string {
  if (at.kind === "persona") {
    const p = find(state.personas, at.id);
    if (p) return personaNameAndRole(p).name;
  }
  const doc = peekDoc(state, at);
  return doc ? plainText(doc.name) : at.id;
}

/*
 * The top of the peek: its kind, where it sits, as links, and whatever its
 * frame puts either side, such as a back button and its close button.
 */
export function PeekHead({ state, at, summary, before, after }: { state: DocqetState; at: PeekAt; summary: Summary; before?: ReactNode; after?: ReactNode }) {
  return (
    <Box component="header" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0, fontSize: 12.5, fontWeight: 600, color: "text.secondary" }}>
      {before}
      <KindIcon kind={at.kind} size={15} />
      <Term id={PEEK_KINDS[at.kind].term}>{PEEK_KINDS[at.kind].one}</Term>
      {summary.where?.length ? (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, minWidth: 0, color: "text.disabled", fontWeight: 500 }}>
          in
          {summary.where.map((w, i) => (
            <Box component="span" key={`${w.kind}:${w.id}`} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
              {i ? "›" : null}
              <Box component="a" href={docHref(w.kind, w.id)} sx={whereSx}>
                {nameOf(state, w)}
              </Box>
            </Box>
          ))}
        </Box>
      ) : null}
      <Box sx={{ flex: 1 }} />
      {after}
    </Box>
  );
}

/*
 * Everything under the header: its name; how it relates to `here`, the
 * page it's peeked from, if they're related directly; where it stands,
 * readiness, maturity and exposure for the kinds that have them, the map's
 * coloring picked out where `coloring` is given, and otherwise what says
 * most for its kind, such as a gap's risk; its sentence; its figures and
 * facts; what it's related to that says most about it; a persona's
 * problems; and its biggest steps, or the riskiest gaps for a kind
 * without steps.
 */
export function PeekBody({
  state,
  at,
  summary: s,
  here,
  coloring,
}: {
  state: DocqetState;
  at: PeekAt;
  summary: Summary;
  here?: PeekAt;
  coloring?: { value: Coloring; onChange: (coloring: Coloring) => void };
}) {
  const doc = peekDoc(state, at);
  const page = (tab?: string) => docHref(at.kind, at.id, tab);
  const relation = here ? relationTo(state, here, at) : null;
  const readiness = s.readiness;
  const problems = s.problems ?? [];
  const description = s.description ?? (doc?.description ? <InlineMarkdown text={doc.description} /> : null);

  return (
    <>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: "-4px" }}>
        {s.picture}
        <div>
          <Box component="h2" sx={{ fontSize: 19, fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.01em", overflowWrap: "anywhere" }}>
            {typeof s.name === "string" && (at.kind === "gap" || at.kind === "tradeoff" || at.kind === "decision") ? <InlineMarkdown text={s.name} /> : s.name}
          </Box>
          {s.role ? <Box sx={{ mt: "2px", fontSize: 13, color: "text.secondary" }}>{s.role}</Box> : null}
        </div>
      </Box>

      {relation ? (
        <Box sx={relationSx}>
          <LinkRoundedIcon sx={{ fontSize: 16, flex: "none", mt: "1px", color: "primary.main" }} />
          <div>
            <Box component="span" sx={{ fontWeight: 600 }}>
              {relation.line}
            </Box>
            {relation.note ? (
              <Box component="span" sx={{ display: "block", mt: "2px", color: "text.secondary" }}>
                <InlineMarkdown text={relation.note} />
              </Box>
            ) : null}
          </div>
        </Box>
      ) : null}

      {readiness ? (
        <Standing
          coloring={coloring}
          labels={at.kind === "capability" ? { stability: "Stability" } : undefined}
          marks={{
            readiness: <ReadinessMark readiness={readiness} of={`Readiness ${at.kind === "persona" ? "for" : "of"} ${s.title}`} inButton={!!coloring} />,
            stability: at.kind === "capability" ? <LevelStanding level={find(state.capabilities, at.id)?.stability ?? DRAFT.id} of={s.title} /> : s.mark,
            risk: isExposed(readiness.exposure, readiness.gaps, readiness.decisions) ? (
              <ExposureMark exposure={readiness.exposure} risk={readiness.gaps} decisions={readiness.decisions} of={s.title} named inButton={!!coloring} />
            ) : (
              <Box component="span" sx={{ color: "text.disabled" }}>
                {readiness.percent === null ? "Nothing started" : "Not exposed"}
              </Box>
            ),
          }}
        />
      ) : s.standing ? (
        <Cells cells={s.standing} />
      ) : null}

      {description ? (
        <Box component="p" sx={{ color: "text.secondary", lineHeight: 1.5 }}>
          {description}
        </Box>
      ) : null}

      {s.figures.length ? (
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 0.75 }}>
          {s.figures.map((f) => (
            <Box
              key={f.label}
              component={f.tab ? "a" : "div"}
              data-navigate={f.tab ? true : undefined}
              href={f.tab ? page(f.tab) : undefined}
              sx={[figureSx, f.tab ? figureLinkSx : null]}
            >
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

      {s.facts?.length ? (
        <Box component="dl" sx={{ display: "grid", gap: 0.75, m: 0 }}>
          {s.facts.map((f) => (
            <div key={f.label}>
              <Box component="dt" sx={{ typography: "overline", color: "text.disabled" }}>
                {f.label}
              </Box>
              <Box component="dd" sx={{ m: 0, fontSize: 13, lineHeight: 1.5 }}>
                {f.value}
              </Box>
            </div>
          ))}
        </Box>
      ) : null}

      {s.lists?.map((l) => (l.items.length ? <Related key={l.label} state={state} list={l} page={page} /> : null))}

      {problems.length ? (
        <section>
          <Box component="h3" sx={{ mb: 0.25, typography: "overline", color: "text.disabled" }}>
            Their <Term id="problem">problems</Term>
          </Box>
          <Box sx={{ "& > ul": { mb: 0 } }}>
            <ProblemRows problems={problems.slice(0, PEEK_PROBLEMS)} bare />
          </Box>
          {problems.length > PEEK_PROBLEMS ? (
            <Box component="a" data-navigate sx={[linkSx, { display: "inline-block", mt: 0.75, fontSize: 12.5 }]} href={page("problems")}>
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
            <Box component="a" data-navigate sx={[linkSx, { display: "inline-block", mt: 0.75, fontSize: 12.5 }]} href={page(STEPS_TAB)}>
              See all steps
            </Box>
          ) : null}
        </section>
      ) : null}

      {s.risk ? <Riskiest risk={s.risk} of={s.title} page={page} /> : null}
    </>
  );
}

/* What it's related to, of one kind: how many, the first few as links, and the way to the rest on its page. */
function Related({ state, list, page }: { state: DocqetState; list: PeekList; page: (tab?: string) => string }) {
  const more = list.items.length - PEEK_RELATED;
  return (
    <section>
      <Box component="h3" sx={{ mb: 0.5, typography: "overline", color: "text.disabled" }}>
        {list.term ? <Term id={list.term}>{list.label}</Term> : list.label} · {list.items.length}
      </Box>
      <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
        {list.items.slice(0, PEEK_RELATED).map((item) => (
          <li key={`${item.kind}:${item.id}`}>
            <DocLink kind={item.kind} id={item.id} name={nameOf(state, item)} sx={{ fontSize: 13, maxWidth: "100%" }} />
          </li>
        ))}
      </Box>
      {more > 0 ? (
        list.tab ? (
          <Box component="a" data-navigate href={page(list.tab)} sx={[linkSx, { display: "inline-block", mt: 0.5, fontSize: 12.5 }]}>
            and {more} more on its page
          </Box>
        ) : (
          <Box sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>and {more} more on its page</Box>
        )
      ) : null}
    </section>
  );
}

/* The riskiest few of the gaps that bear on it, each opening its own peek, with their spread, and the way to them all on its page. */
function Riskiest({ risk, of, page }: { risk: NonNullable<Summary["risk"]>; of: string; page: (tab?: string) => string }) {
  const riskiest = risk.across.items.slice(0, PEEK_GAPS);
  if (!riskiest.length) return null;
  return (
    <section>
      <Box component="h3" sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 0.75, typography: "overline", color: "text.disabled" }}>
        Riskiest <Term id="gap">gaps</Term>
        <Box component="span" sx={{ display: "inline-flex", letterSpacing: 0, textTransform: "none" }}>
          <RiskScore risk={risk.across} of={of} />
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
      {risk.across.items.length > riskiest.length ? (
        <Box component="a" data-navigate sx={[linkSx, { display: "inline-block", mt: 0.5, fontSize: 12.5 }]} href={page(risk.tab)}>
          All {risk.across.items.length} gaps
        </Box>
      ) : null}
    </section>
  );
}

/* The way to its page, the peek's one filled button: always to the page, never another peek. */
export function OpenPage({ at }: { at: PeekAt }) {
  return (
    <Box component="a" data-navigate sx={openSx} href={docHref(at.kind, at.id)}>
      Open page
      <ArrowForwardRoundedIcon sx={{ fontSize: 17 }} />
    </Box>
  );
}

/*
 * Where it stands: its readiness, and the maturity and exposure it's worked
 * out from, side by side, so whether it's early or at risk reads at a
 * glance. On the map, what the cards are colored by is picked out, so the
 * peek reads with the canvas, and each of the others colors them by itself;
 * elsewhere they're only figures.
 */
function Standing({
  coloring,
  marks,
  labels,
}: {
  coloring?: { value: Coloring; onChange: (coloring: Coloring) => void };
  marks: Record<Coloring, ReactNode>;
  /* A cell's own name where it isn't the coloring's: a capability's maturity is its stability level, so it's called that. */
  labels?: Partial<Record<Coloring, string>>;
}) {
  return (
    /* Each column as wide as its longest word at least, such as "Experimental", the others giving up the room, so none spills out of its cell. */
    <Box role="group" aria-label="Where it stands" sx={cellsSx}>
      {COLORINGS.map((l) => {
        const label = labels?.[l.id] ?? l.label;
        const inside = (
          <>
            <Box component="span" sx={cellLabelSx}>
              {label}
            </Box>
            <Box component="span" sx={cellValueSx}>
              {marks[l.id]}
            </Box>
          </>
        );
        return coloring ? (
          <Box
            key={l.id}
            component="button"
            type="button"
            sx={[cellSx, cellButtonSx]}
            aria-pressed={coloring.value === l.id}
            aria-label={coloring.value === l.id ? `${label}: the map is colored by it` : `Color the map by ${l.label.toLowerCase()}`}
            onClick={() => coloring.onChange(l.id)}
          >
            {inside}
          </Box>
        ) : (
          <Box key={l.id} sx={cellSx}>
            {inside}
          </Box>
        );
      })}
    </Box>
  );
}

/* Where it stands, for a kind without readiness, laid out as readiness is. */
function Cells({ cells }: { cells: PeekCell[] }) {
  return (
    <Box role="group" aria-label="Where it stands" sx={cellsSx}>
      {cells.map((c) => (
        <Box key={c.label} sx={cellSx}>
          <Box component="span" sx={cellLabelSx}>
            {c.label}
          </Box>
          <Box component="span" sx={[cellValueSx, { fontSize: 13.5, fontWeight: 600 }]}>
            {c.value}
          </Box>
        </Box>
      ))}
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

const cellsSx: SystemStyleObject<Theme> = { display: "grid", gridTemplateColumns: "repeat(3, minmax(min-content, 1fr))", gap: 0.75 };

/*
 * One of where it stands, laid out as the figures under it are. Its mark
 * wraps its band's name under the ring or pie when the cell is too narrow
 * for both.
 */
const cellSx: SystemStyleObject<Theme> = {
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
  "& :is(.explore-level, .exposure-named, .readiness)": {
    flex: "0 1 auto",
    flexWrap: "wrap",
    rowGap: "2px",
    columnGap: 0.75,
    fontSize: 13,
    whiteSpace: "normal",
  },
};

/* On the map, each one colors the cards by itself, and the one they're colored by is picked out. */
const cellButtonSx: SystemStyleObject<Theme> = {
  cursor: "pointer",
  "&:hover": { borderColor: "surface.borderStrong" },
  "&[aria-pressed=true]": { borderColor: "primary.main", bgcolor: "surface.accentSoft", cursor: "default" },
};

const cellLabelSx: SystemStyleObject<Theme> = { fontSize: 11.5, lineHeight: 1.3, fontWeight: 500, color: "text.secondary" };
const cellValueSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  alignSelf: "stretch",
  minWidth: 0,
  minHeight: 24,
  "& > *": { minWidth: 0 },
};

/* How it relates to the page, edged in the accent, so it's the first thing read after its name. */
const relationSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "flex-start",
  gap: 1,
  px: 1.25,
  py: 1,
  fontSize: 13,
  lineHeight: 1.45,
  bgcolor: "surface.accentSoft",
  borderRadius: "7px",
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

/* What it sits in, in the header: faint, lit on hover, cut short when long. */
const whereSx: SystemStyleObject<Theme> = {
  minWidth: 0,
  maxWidth: 140,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  color: "text.secondary",
  textDecoration: "none",
  "&:hover": { color: "primary.main" },
};

/* One of the three figures. */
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
};

/* A figure that links to where its page lists them. */
const figureLinkSx: SystemStyleObject<Theme> = { "&:hover": { borderColor: "primary.main", bgcolor: "surface.accentSoft" } };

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

/* A small square button in the peek's header, such as its close or back button. */
export const headButtonSx: SystemStyleObject<Theme> = {
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  width: 28,
  height: 28,
  p: 0,
  color: "text.secondary",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "5px",
  cursor: "pointer",
  "&:hover": { color: "text.primary", bgcolor: "surface.accentSoft" },
};
