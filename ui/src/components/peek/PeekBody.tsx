// docqet:implements capability:peek-at-a-related-doc capability:view-the-map
import { useId, useRef, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";
import { DocLink, KindIcon } from "../indexParts";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { ProblemRows } from "../Problems";
import { ReadinessMark } from "../Readiness";
import { ExposureMark, GapRiskMark } from "../risk/RiskScore";
import { StabilityTrack } from "../stability/StabilityTrack";
import { DRAFT, STABILITY, levelColor, type StabilityMarkLevel } from "../stability/stability";
import { DetailsPopover } from "../popovers/DetailsPopover";
import { StabilityDetails } from "../popovers/StabilityDetails";
import { StepRows, StepsFigure, bestStep } from "../steps/Steps";
import { causeHref, causeName, riskiest } from "../doc/Standing";
import { Term } from "../term/Term";
import { docHref, type PeekAt } from "../../routes";
import { find, isExposed, type DocqetState, type Readiness } from "../../state";
import { COLORINGS, type Coloring } from "../../pages/map/components/coloring";
import { PEEK_KINDS, peekDoc, relationTo, type PeekCell, type PeekSection, type Summary } from "./summary";
import type { FigureKind, FigureOf } from "../popovers/FigureParts";

/*
 * The peek's content, the same wherever it opens, on the map, a doc's map or
 * over a doc's page: a glance at what something is, how it relates, and
 * where it stands, then what it's related to, a section for each kind,
 * never all of it. Its header and its way out are its frame's. What leads
 * to the doc's own page, such as "See all", is marked `data-navigate`, so it
 * goes there; any other doc it names is a link the frame can peek at.
 */

/* How many of a section the peek lists before linking to the rest on its page. */
const PEEK_ROWS = 5;

/* Which sections are open for each kind, kept while the app is open, so the next peek at that kind opens the same. Before any's been opened or closed, the first is. */
const opened = new Map<PeekAt["kind"], string[]>();

/* A doc's name as the peek lists it: plain, and a persona's without their role. */
export function nameOf(state: DocqetState, at: PeekAt): string {
  if (at.kind === "persona") {
    const p = find(state.personas, at.id);
    if (p) return p.name;
  }
  const doc = peekDoc(state, at);
  return doc ? plainText(doc.name) : at.id;
}

/*
 * The top of the peek: its kind, and whatever its frame puts either side,
 * such as its window's controls. Where it sits is under its name, so the
 * header is never mistaken for a trail.
 */
export function PeekHead({ at, before, after }: { at: PeekAt; before?: ReactNode; after?: ReactNode }) {
  return (
    <Box component="header" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0, fontSize: 12.5, fontWeight: 600, color: "text.secondary" }}>
      {before}
      <KindIcon kind={at.kind} size={15} />
      <Term id={PEEK_KINDS[at.kind].term}>{PEEK_KINDS[at.kind].one}</Term>
      <Box sx={{ flex: 1 }} />
      {after}
    </Box>
  );
}

/*
 * Everything under the header, in the same order for every kind: who or
 * what it is; how it relates to `here`, the page or the peek it was opened
 * from; its sentence, always, and anything short it says beside it; where
 * it stands: for what has a readiness, as its page's header says it, its
 * readiness, the step that would raise it most and its biggest risk; for
 * a capability, its readiness, level and exposure, the map's coloring
 * picked out where `coloring` is given; and otherwise what says most for
 * its kind, such as a gap's risk; three figures for what
 * it's most related to, each opening its section; then a section for each
 * kind of thing it's related to, folding open and shut, the first few of
 * each, most wanting attention first, and the way to all of them on its
 * page.
 */
export function PeekBody({
  state,
  at,
  summary: s,
  here,
  hereName,
  coloring,
}: {
  state: DocqetState;
  at: PeekAt;
  summary: Summary;
  /* What it relates to: the page it's peeked from, or the peek it was opened from, named by `hereName`. */
  here?: PeekAt;
  hereName?: string;
  coloring?: { value: Coloring; onChange: (coloring: Coloring) => void };
}) {
  const doc = peekDoc(state, at);
  const page = (tab?: string) => docHref(at.kind, at.id, tab);
  const relation = here ? relationTo(state, here, at, hereName) : null;
  const readiness = s.readiness;
  const description = s.description ?? (doc?.description ? <InlineMarkdown text={doc.description} /> : null);
  const sectionsBox = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string[]>(() => opened.get(at.kind) ?? s.open ?? (s.sections[0] ? [s.sections[0].id] : []));
  const remember = (next: string[]) => {
    opened.set(at.kind, next);
    setOpen(next);
  };
  const toggle = (id: string) => remember(open.includes(id) ? open.filter((x) => x !== id) : [...open, id]);
  /* A figure opens its section and brings it into view. */
  const reveal = (id: string) => {
    if (!open.includes(id)) remember([...open, id]);
    requestAnimationFrame(() =>
      sectionsBox.current
        ?.querySelector(`[data-section="${CSS.escape(id)}"]`)
        ?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }),
    );
  };
  const has = (id: string | undefined) => !!id && s.sections.some((x) => x.id === id);

  return (
    <>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: "-4px" }}>
        {s.picture}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box component="h2" sx={{ fontSize: 19, fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.01em", overflowWrap: "anywhere" }}>
            {typeof s.name === "string" && (at.kind === "gap" || at.kind === "tradeoff" || at.kind === "decision") ? <InlineMarkdown text={s.name} /> : s.name}
          </Box>
          {s.role ? <Box sx={{ mt: "2px", fontSize: 13, color: "text.secondary" }}>{s.role}</Box> : null}
          {s.where?.length ? (
            <Box sx={{ mt: "2px", fontSize: 13, color: "text.secondary" }}>
              {at.kind === "component" ? "Within " : "In "}
              {[...s.where].reverse().map((w, i) => (
                <Box component="span" key={`${w.kind}:${w.id}`}>
                  {i ? " · " : null}
                  <Box component="a" href={docHref(w.kind, w.id)} sx={whereSx}>
                    <KindIcon kind={w.kind} size={13} />
                    {nameOf(state, w)}
                  </Box>
                </Box>
              ))}
            </Box>
          ) : null}
        </Box>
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

      <Box component="p" sx={{ color: description ? "text.secondary" : "text.disabled", lineHeight: 1.5 }}>
        {description ?? "No description yet."}
      </Box>

      {s.facts?.length ? (
        <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 0.75, m: 0 }}>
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

      {s.sides ?? null}

      {readiness && at.kind === "capability" ? (
        <Standing
          coloring={coloring}
          labels={{ stability: "Stability" }}
          marks={{
            readiness: <ReadinessMark readiness={readiness} of={{ kind: "capability", name: s.title, id: at.id }} inButton={!!coloring} />,
            stability: <LevelStanding level={find(state.capabilities, at.id)?.stability ?? DRAFT.id} of={s.title} />,
            risk: isExposed(readiness.exposure, readiness.gaps, readiness.decisions) ? (
              <ExposureMark
                exposure={readiness.exposure}
                risk={readiness.gaps}
                decisions={readiness.decisions}
                of={{ kind: "capability", name: s.title, id: at.id }}
                readiness={readiness}
                named
                inButton={!!coloring}
              />
            ) : (
              <Box component="span" sx={{ color: "text.disabled" }}>
                {readiness.percent === null ? "Nothing started" : "Not exposed"}
              </Box>
            ),
          }}
        />
      ) : readiness ? (
        <Cells cells={rollUpCells(readiness, { kind: at.kind as FigureKind, name: s.title, id: at.id }, s.readinessFrom)} />
      ) : s.status?.length ? (
        <Cells cells={s.status} />
      ) : null}

      {s.cards.length ? (
        <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${s.cards.length}, 1fr)`, gap: 0.75 }}>
          {s.cards.map((c) => {
            const opens = has(c.section);
            const inside = (
              <>
                <Box component="span" sx={{ fontSize: 18, fontWeight: 700, fontVariantNumeric: "tabular-nums", lineHeight: 1.2 }}>
                  {c.value}
                </Box>
                <Box component="span" sx={{ fontSize: 11.5, lineHeight: 1.3, color: "text.secondary" }}>
                  {c.label}
                </Box>
              </>
            );
            return opens ? (
              <Box
                key={c.label}
                component="button"
                type="button"
                sx={[figureSx, figureButtonSx]}
                onClick={() => reveal(c.section!)}
                aria-label={`${c.label}: ${c.value}, show them`}
              >
                {inside}
              </Box>
            ) : (
              <Box key={c.label} sx={figureSx}>
                {inside}
              </Box>
            );
          })}
        </Box>
      ) : null}

      {s.sections.some((x) => x.fixed) ? (
        <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 3, mt: 1 }}>
          {s.sections
            .filter((x) => x.fixed)
            .map((x) => (
              <Fixed key={x.id} section={x}>
                <SectionList state={state} at={at} section={x} page={page} />
              </Fixed>
            ))}
        </Box>
      ) : null}

      {s.sections.some((x) => !x.fixed) ? (
        <Box ref={sectionsBox} sx={{ display: "flex", flexDirection: "column", borderTop: 1, borderColor: "divider" }}>
          {s.sections
            .filter((x) => !x.fixed)
            .map((x) => (
              <Fold key={x.id} section={x} open={open.includes(x.id)} onToggle={() => toggle(x.id)}>
                <SectionList state={state} at={at} section={x} page={page} />
              </Fold>
            ))}
        </Box>
      ) : null}
    </>
  );
}

/* One section, folding open and shut from its heading, which says how many it holds. */
export function Fold({
  section,
  open,
  onToggle,
  children,
}: {
  /* No count for a section that isn’t of several things. */
  section: Pick<PeekSection, "id" | "label"> & { count?: number };
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <Box component="section" data-section={section.id} sx={{ borderBottom: 1, borderColor: "divider" }}>
      <Box component="h3" sx={{ m: 0 }}>
        <Box component="button" type="button" aria-expanded={open} aria-controls={id} onClick={onToggle} sx={foldButtonSx}>
          <ExpandMoreRoundedIcon sx={{ fontSize: 18, color: "text.disabled", transition: "transform 150ms", transform: open ? "none" : "rotate(-90deg)" }} />
          <Box component="span" sx={{ flex: 1, minWidth: 0, textAlign: "left" }}>
            {section.label}
          </Box>
          <Box component="span" sx={{ color: "text.disabled", fontVariantNumeric: "tabular-nums" }}>
            {section.count}
          </Box>
        </Box>
      </Box>
      {open ? (
        <Box id={id} sx={{ pb: 1.25 }}>
          {children}
        </Box>
      ) : null}
    </Box>
  );
}

/*
 * A section that's always open, for what's read rather than browsed, set
 * apart by type and space alone: a subheading in the body's own type,
 * larger and bolder than what's under it, then a small mark if it has one,
 * such as a level's, and how many it holds quietly after it; then what it
 * holds.
 */
function Fixed({ section, children }: { section: PeekSection; children: ReactNode }) {
  return (
    <Box component="section" data-section={section.id}>
      <Box
        component="h3"
        sx={{ display: "flex", alignItems: "baseline", gap: 1, m: 0, mb: 1.25, fontSize: 14.5, fontWeight: 700, lineHeight: 1.35, color: "text.primary" }}
      >
        <span>{section.label}</span>
        {section.mark ? (
          <Box component="span" sx={{ display: "inline-flex", alignSelf: "center" }}>
            {section.mark}
          </Box>
        ) : null}
        <Box component="span" sx={{ fontSize: 12.5, fontWeight: 500, color: "text.disabled", fontVariantNumeric: "tabular-nums" }}>
          {section.count}
        </Box>
      </Box>
      {children}
    </Box>
  );
}

/* What a section lists, the first few, then the way to all of them on its page. */
function SectionList({ state, at, section: x, page }: { state: DocqetState; at: PeekAt; section: PeekSection; page: (tab?: string) => string }) {
  const more = x.count - PEEK_ROWS;
  const all =
    more > 0 ? (
      <Box component="a" data-navigate href={page(x.tab)} sx={[linkSx, { display: "inline-block", mt: 0.75, fontSize: 12.5 }]}>
        See all {x.count}
      </Box>
    ) : null;

  if (x.body) return <>{x.body}</>;
  if (x.steps) return <StepRows state={state} readiness={x.steps} here={peekDoc(state, at)} opens={page(x.tab)} limit={PEEK_ROWS} />;
  if (x.problems)
    return (
      <>
        <Box sx={{ "& > ul": { mb: 0 } }}>
          <ProblemRows problems={x.problems.slice(0, PEEK_ROWS)} bare />
        </Box>
        {all}
      </>
    );
  if (x.gaps)
    return (
      <>
        <Box component="ul" sx={{ display: "flex", flexDirection: "column" }}>
          {x.gaps.items.slice(0, PEEK_ROWS).map(({ item: g, risk: r }) => (
            <li key={g.id}>
              <Box component="a" sx={riskRowSx} href={docHref("gap", g.id)}>
                <Box component="span" sx={riskMarkSx}>
                  <GapRiskMark risk={r} inButton />
                </Box>
                <Box component="span" sx={clampSx}>
                  <InlineMarkdown text={g.name} />
                </Box>
              </Box>
            </li>
          ))}
        </Box>
        {all}
      </>
    );
  if (x.decisions)
    return (
      <>
        <Box component="ul" sx={{ display: "flex", flexDirection: "column" }}>
          {x.decisions.slice(0, PEEK_ROWS).map((d) => (
            <li key={d.id}>
              <Box component="a" sx={riskRowSx} href={docHref("decision", d.id)}>
                <Box component="span" sx={riskMarkSx}>
                  {d.risk ? (
                    <GapRiskMark risk={d.risk} inButton />
                  ) : (
                    <Box component="span" sx={{ fontSize: 12, color: "text.disabled" }}>
                      Unrated
                    </Box>
                  )}
                </Box>
                <Box component="span" sx={clampSx}>
                  <InlineMarkdown text={d.name} />
                </Box>
              </Box>
            </li>
          ))}
        </Box>
        {all}
      </>
    );
  if (x.places)
    return (
      <>
        <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
          {x.places.slice(0, PEEK_ROWS).map((p) => (
            <Box
              component="li"
              key={`${p.project ?? ""}:${p.file}:${p.line}`}
              sx={{ fontFamily: "monospace", fontSize: 12, color: "text.secondary", overflowWrap: "anywhere" }}
            >
              {p.file}:{p.line}
            </Box>
          ))}
        </Box>
        {all}
      </>
    );
  return (
    <>
      {x.rows?.length ? (
        <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
          {x.rows.slice(0, PEEK_ROWS).map((r) => (
            <li key={`${r.at.kind}:${r.at.id}`}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
                <DocLink kind={r.at.kind} id={r.at.id} name={nameOf(state, r.at)} sx={{ fontSize: 13, flex: "0 1 auto" }} />
                <Box sx={{ flex: 1 }} />
                {r.after}
              </Box>
              {r.note ? (
                <Box sx={{ mt: "2px", pl: "22px", fontSize: 12, lineHeight: 1.4, color: "text.secondary" }}>
                  <InlineMarkdown text={r.note} />
                </Box>
              ) : null}
            </li>
          ))}
        </Box>
      ) : null}
      {x.lines?.length ? (
        <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.5, mt: x.rows?.length ? 0.75 : 0 }}>
          {x.lines.slice(0, PEEK_ROWS).map((l) => (
            <Box component="li" key={l} sx={{ fontSize: 13, lineHeight: 1.45 }}>
              <InlineMarkdown text={l} />
            </Box>
          ))}
        </Box>
      ) : null}
      {all}
    </>
  );
}

/* The way to its page, the peek's one filled button: always to the page, never another peek. */
export function OpenPage({ href }: { href: string }) {
  return (
    <Box component="a" data-navigate sx={openSx} href={href}>
      Open page
      <ArrowForwardRoundedIcon sx={{ fontSize: 17 }} />
    </Box>
  );
}

/*
 * Where a capability stands: its readiness, and the level and exposure it's
 * worked out from, side by side, so whether it's early or at risk reads at
 * a glance. On the map, what the cards are colored by is picked out, so the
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

/*
 * Where something made of capabilities stands, as its page's header says it:
 * its readiness, the step that would raise it most, and its biggest risk,
 * the riskiest gap or rated decision open on it, linking to it. What its readiness is made of,
 * maturity and exposure, is in the readiness's popover.
 */
function rollUpCells(readiness: Readiness, of: FigureOf, from?: string): PeekCell[] {
  const quiet = (text: string) => (
    <Box component="span" sx={{ color: "text.disabled", fontWeight: 500 }}>
      {text}
    </Box>
  );
  const started = readiness.percent !== null;
  const cause = riskiest(readiness.exposure);
  const exposed = isExposed(readiness.exposure, readiness.gaps, readiness.decisions);
  return [
    { label: "Readiness", value: <ReadinessMark readiness={readiness} of={of} from={from} /> },
    { label: "Next step", value: !started ? quiet("Not started") : bestStep(readiness) ? <StepsFigure readiness={readiness} /> : quiet("None") },
    {
      label: "Biggest risk",
      value: !started ? (
        quiet("Not started")
      ) : exposed && cause ? (
        <Box component="a" href={causeHref(cause)} sx={riskSx}>
          {plainText(causeName(cause))}
        </Box>
      ) : (
        quiet(exposed ? "Nothing at stake" : "Nothing open")
      ),
    },
  ];
}

/* Its biggest risk, by name, in two lines at most, as the peek's other links are. */
const riskSx: SystemStyleObject<Theme> = {
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
  overflowWrap: "anywhere",
  color: "inherit",
  textDecoration: "none",
  "&:hover": { color: "primary.main" },
};

/* Where it stands, for a kind without readiness, laid out as readiness is. */
export function Cells({ cells }: { cells: PeekCell[] }) {
  return (
    <Box role="group" aria-label="Where it stands" sx={[cellsSx, { gridTemplateColumns: `repeat(${cells.length}, minmax(min-content, 1fr))` }]}>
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
export const relationSx: SystemStyleObject<Theme> = {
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

/* What it sits in, under its name: quiet, lit on hover. */
/* One place it's in, its kind's icon before its name, so an area isn't taken for a feature. */
const whereSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: "4px",
  verticalAlign: "bottom",
  color: "inherit",
  textDecoration: "none",
  "&:hover": { color: "primary.main", textDecoration: "underline" },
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

/* A figure that opens its section. */
const figureButtonSx: SystemStyleObject<Theme> = {
  font: "inherit",
  textAlign: "left",
  bgcolor: "transparent",
  cursor: "pointer",
  "&:hover": { borderColor: "primary.main", bgcolor: "surface.accentSoft" },
};

/* A section's heading: the whole width opens and shuts it. */
const foldButtonSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 0.75,
  width: "100%",
  py: 1,
  px: 0,
  font: "inherit",
  typography: "overline",
  color: "text.secondary",
  bgcolor: "transparent",
  border: 0,
  cursor: "pointer",
  "&:hover": { color: "text.primary" },
};

/* A gap's or decision's row, its risk first, lit while hovered, reaching into the panel's padding. */
const riskRowSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "flex-start",
  gap: 1.25,
  p: "6px 8px",
  mx: -1,
  borderRadius: "6px",
  color: "inherit",
  textDecoration: "none",
  "&:hover": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 4%, transparent)` },
};

/* Each risk the same width, so the names line up. */
const riskMarkSx: SystemStyleObject<Theme> = { flex: "none", display: "flex", alignItems: "center", minWidth: 52, height: 19 };

const clampSx: SystemStyleObject<Theme> = {
  fontSize: 13,
  lineHeight: 1.45,
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: 2,
  overflow: "hidden",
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
