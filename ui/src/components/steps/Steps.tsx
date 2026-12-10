// docqet:implements capability:find-the-next-step
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import EastRoundedIcon from "@mui/icons-material/EastRounded";
import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import KeyboardDoubleArrowUpRoundedIcon from "@mui/icons-material/KeyboardDoubleArrowUpRounded";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import Tooltip from "@mui/material/Tooltip";
import { keyframes, type Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { forwardRef, useState, type ReactNode } from "react";
import { useStatusFor } from "../../model";
import { usePopoverLinks } from "../popovers/DetailsPopover";
import { docHref } from "../../routes";
import { docOf, nextLevel, onOf, type Capability, type Doc, type DocqetState, type Level, type Readiness, type Step } from "../../state";
import { decisionHref } from "../Fields";
import { ReadFallback } from "../ReadFallback";
import { readinessColor } from "../Readiness";
import { visuallyHiddenSx } from "../indexParts";
import { LeftMark, gapKind } from "../left/LeftMark";
import { InlineMarkdown, plainText } from "../markdown/Markdown";
import { AreaIcon, ConstraintIcon, ProblemIcon } from "../names";
import { PersonaIcon } from "../Personas";
import { Section } from "../shell/layout";
import { STABILITY, levelColor } from "../stability/stability";

/*
 * Steps: what would make something more ready, and by how much, as the
 * server works them out with its readiness.
 *
 * They're of three kinds, Promotion, Gap and Decision, each named and
 * marked the same wherever a step shows. A full list groups them by kind,
 * each kind most first, under its name; where kinds are mixed, such as the
 * map's peek, each row is tagged with its kind. They're rolled up by part,
 * one level below what's being
 * looked at: an area's or a feature's gaps are one row, closing them all,
 * and so are its decisions and its promotions, so looking higher up shows a few
 * big steps rather than many small ones. Opening a rolled-up row looks
 * into that part in place, under the row: its steps of the row's kind one
 * level down, each still adding what it adds here, any rolled up again
 * opening the same way. Where a row is, its part or the docs its gap or
 * decision is on, links to that doc. A step that holds back more than one part stays a row of
 * its own, and a part with one step of a kind shows that step. Steps that
 * add less than 1% fold away.
 *
 * Each row shows one figure, what it would add, on a bar of readiness:
 * now, solid in readiness's color, and what it would add carried on from
 * it, hatched. Pointing at a row shows the bar as it would be, the gain
 * glowing, and pointing at the figure says readiness now and with it.
 *
 * They're what could be done, not a finish line: nothing here says anything
 * is done, or has to be. With none, it says only that nothing written down
 * would raise readiness now. Each one's words are conditional, what it
 * would do, never an instruction.
 */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/* How much readiness a step would add, as a whole percentage: "+14%", or "+<1%" for a sliver. */
export const gainText = (gain: number) => (gain < 0.5 ? "+<1%" : `+${Math.round(gain)}%`);

/* Readiness now and as it would be with a step taken: "Readiness 31% now, 45% with this". */
function readinessMove(now: number, gain: number): string {
  const from = Math.round(now);
  const to = Math.round(Math.min(now + gain, 100));
  return `Readiness ${from}% now, ${to === from ? `still about ${to}%` : `${to}%`} with this`;
}

/* The tab on a page that lists its steps. */
export const STEPS_TAB = "steps";

/* What a step is about, in a few plain words, for a note or a label: "closing Calendar needs a mouse". */
export function stepWords(s: Step): string {
  const of = s.feature ?? s.area;
  if (s.kind === "promote" && s.capability && s.to) return `${s.capability.name} reaching ${STABILITY[s.to].name}`;
  if ((s.kind === "promote-feature" || s.kind === "promote-area") && of) return `promoting ${of.name}’s ${s.capabilities.length} capabilities`;
  if (s.kind === "close" && s.gap) return `closing ${plainText(s.gap.name)}`;
  if (s.kind === "answer" && s.decision) return `answering ${plainText(s.decision.name)}`;
  if (s.kind === "close-several" && of) return `closing ${of.name}’s ${s.steps.length} gaps`;
  if (s.kind === "answer-several" && of) return `answering ${of.name}’s ${s.steps.length} decisions`;
  return "";
}

/* ——— Rows ——— */

/*
 * The three kinds of step, Promotion, Gap and Decision, named and marked the
 * same wherever a step shows: as a section's heading, or as a tag on a row
 * among other kinds.
 */
export type StepGroup = "gap" | "promotion" | "decision";
const groupOf = (s: Step): StepGroup =>
  s.kind === "close" || s.kind === "close-several" ? "gap" : s.kind === "answer" || s.kind === "answer-several" ? "decision" : "promotion";
const GROUPS: Record<StepGroup, { title: string; name: string; one: string; many: string }> = {
  promotion: { title: "Promotions", name: "Promotion", one: "promotion", many: "promotions" },
  gap: { title: "Gaps", name: "Gap", one: "gap", many: "gaps" },
  decision: { title: "Decisions", name: "Decision", one: "decision", many: "decisions" },
};

/* Whether a step is several rolled into one, which opens into them. */
const rolled = (s: Step) => s.kind === "close-several" || s.kind === "answer-several" || s.kind === "promote-feature" || s.kind === "promote-area";

/* Where a step is: the part it's rolled up from, the capability it promotes, or a doc its gap or decision is on. */
export type Where = { kind: "area" | "feature" | "capability" | "persona" | "problem" | "constraint" | "mechanism" | "component"; doc: Doc };

/* Where a step is: one part, or every doc its gap or decision is on, among those showing. */
function whereOf(state: DocqetState, s: Step): Where[] {
  if (s.feature && rolled(s)) return [{ kind: "feature", doc: s.feature }];
  if (s.area && rolled(s)) return [{ kind: "area", doc: s.area }];
  if (s.kind === "promote" && s.capability) return [{ kind: "capability", doc: s.capability }];
  const item = s.kind === "answer" ? s.decision : s.kind === "close" ? s.gap : null;
  return (item ? onOf(item) : []).flatMap(({ type, id }) => {
    const doc = docOf(state, type, id);
    return doc ? [{ kind: type as Where["kind"], doc }] : [];
  });
}

/* A step to show, with where it is and, for several rolled into one, the part it opens into. */
type Row = { step: Step; where: Where[]; part: Where | null };

/* One step's identity, so a step in more than one part is one row. */
const keyOf = (s: Step) => [s.kind, s.capability?.id, s.to, s.feature?.id, s.area?.id, s.gap?.id, s.decision?.id].join("/");

/* A readiness's steps as rows, most first: each part's, each kind rolled up into one, and each step that spans more than one part, once. */
function rowsOf(state: DocqetState, readiness: Readiness): Row[] {
  const seen = new Set<string>();
  const rows: Row[] = [];
  for (const part of readiness.parts) {
    for (const step of part.steps) {
      const key = keyOf(step);
      if (seen.has(key)) continue;
      seen.add(key);
      const where = whereOf(state, step);
      rows.push({ step, where, part: rolled(step) ? (where[0] ?? null) : null });
    }
  }
  return rows.sort((a, b) => b.step.gain - a.step.gain);
}

/* How many rows a readiness's steps make: each part's, rolled up, and each that spans parts, once each. */
export function stepCount(readiness: Readiness): number {
  return new Set(readiness.parts.flatMap((part) => part.steps.map(keyOf))).size;
}

/* The step that would lift something most by `lift`, such as what it adds to maturity, rolled up or not, if any lifts it at all. */
export function bestStepBy(readiness: Readiness, lift: (s: Step) => number): Step | null {
  let best: Step | null = null;
  for (const part of readiness.parts) for (const s of part.steps) if (lift(s) > 0 && (!best || lift(s) > lift(best))) best = s;
  return best;
}

/* The step that would add most, rolled up or not, if any. */
export function bestStep(readiness: Readiness): Step | null {
  let best: Step | null = null;
  for (const part of readiness.parts) for (const s of part.steps) if (!best || s.gain > best.gain) best = s;
  return best;
}

/* How many single steps a row stands for: its gaps, decisions or capabilities when rolled up. */
const countOf = (s: Step) =>
  s.kind === "close-several" || s.kind === "answer-several"
    ? s.steps.length
    : s.kind === "promote-feature" || s.kind === "promote-area"
      ? s.capabilities.length
      : 1;

/* ——— Marks ——— */

/* A level's name, in its color. */
function LevelMark({ level }: { level: Level }) {
  return (
    <Box
      component="span"
      sx={[
        { display: "inline-flex", alignItems: "center", fontSize: 11, fontWeight: 650, letterSpacing: "0.04em", textTransform: "uppercase" },
        levelColor(level),
      ]}
    >
      {STABILITY[level].name}
    </Box>
  );
}

/* A promotion's move: the level's name now, an arrow, then next, each in its level's color. */
function LevelMove({ from, to }: { from: Level | null; to: Level }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "6px", flex: "none", whiteSpace: "nowrap" }}>
      {from ? (
        <>
          <LevelMark level={from} />
          <EastRoundedIcon aria-hidden sx={{ fontSize: 12, color: "text.secondary" }} />
        </>
      ) : null}
      <LevelMark level={to} />
    </Box>
  );
}

const WHERE: Record<Where["kind"], { one: string; many: string; color: string; icon: ReactNode }> = {
  area: { one: "Area", many: "areas", color: "text.secondary", icon: <AreaIcon size={14} /> },
  feature: { one: "Feature", many: "features", color: "secondary.main", icon: <WidgetsOutlinedIcon sx={{ fontSize: 14, color: "secondary.main" }} /> },
  capability: { one: "Capability", many: "capabilities", color: "primary.main", icon: <BoltOutlinedIcon sx={{ fontSize: 15, color: "primary.main" }} /> },
  persona: { one: "Persona", many: "personas", color: "text.secondary", icon: <PersonaIcon size={14} /> },
  problem: { one: "Problem", many: "problems", color: "text.secondary", icon: <ProblemIcon size={14} /> },
  constraint: { one: "Constraint", many: "constraints", color: "text.secondary", icon: <ConstraintIcon size={14} /> },
  mechanism: { one: "Mechanism", many: "mechanisms", color: "text.secondary", icon: <HubOutlinedIcon sx={{ fontSize: 13, color: "text.secondary" }} /> },
  component: { one: "Component", many: "components", color: "text.secondary", icon: <ExtensionOutlinedIcon sx={{ fontSize: 13, color: "text.secondary" }} /> },
};

/* Where a step is, as a chip: its kind's icon, in its color, and its name, on a tint of that color. */
export function WhereChip({ where }: { where: Where }) {
  const { one } = WHERE[where.kind];
  return (
    <Tooltip title={`${one}: ${where.doc.name}`}>
      <ChipBox kind={where.kind}>{where.doc.name}</ChipBox>
    </Tooltip>
  );
}

/* How many docs of a kind a step is on, as a chip, in place of one chip each: "30 capabilities". Pointed at, it names the first few. */
function WhereCount({ kind, docs }: { kind: Where["kind"]; docs: Doc[] }) {
  const names = docs.slice(0, 5).map((d) => d.name);
  const more = docs.length - names.length;
  return (
    <Tooltip title={`${names.join(", ")}${more ? `, and ${more} more` : ""}`}>
      <ChipBox kind={kind}>{`${docs.length} ${WHERE[kind].many}`}</ChipBox>
    </Tooltip>
  );
}

/* A chip's box: the kind's icon, in its color, and the words, on a tint of that color. */
const ChipBox = forwardRef<HTMLSpanElement, { kind: Where["kind"]; children: ReactNode }>(function ChipBox({ kind, children, ...rest }, ref) {
  const { one, color, icon } = WHERE[kind];
  return (
    <Box
      component="span"
      ref={ref}
      {...rest}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        maxWidth: "100%",
        px: "8px",
        py: "3px",
        borderRadius: "5px",
        fontSize: 12.5,
        fontWeight: 600,
        lineHeight: 1.3,
        color: "text.primary",
        bgcolor: (t) =>
          `color-mix(in srgb, ${color === "text.secondary" ? t.vars.palette.text.primary : color === "secondary.main" ? t.vars.palette.secondary.main : t.vars.palette.primary.main} ${color === "text.secondary" ? 7 : 10}%, transparent)`,
      }}
    >
      <Box component="span" role="img" aria-label={one} sx={{ display: "inline-flex", flex: "none" }}>
        {icon}
      </Box>
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {children}
      </Box>
    </Box>
  );
});

/* A kind's mark, before its name: a gap's dotted circle, a decision's question mark, or a promotion's chevrons up, a level up. */
function GroupMark({ group, size = 16 }: { group: StepGroup; size?: number }) {
  if (group === "gap") return <LeftMark kind="product-gap" size={size} decorative />;
  if (group === "decision") return <LeftMark kind="decision" size={size} decorative />;
  return <KeyboardDoubleArrowUpRoundedIcon aria-hidden sx={{ fontSize: size + 2, color: "text.primary" }} />;
}

/* Each kind's color, for its tag: gaps amber and decisions cyan, as they're marked everywhere, and promotions in the text's color, their levels carrying color. */
const TAG_COLOR: Record<StepGroup, "warning" | "decision" | "text"> = { gap: "warning", decision: "decision", promotion: "text" };

/* A step's kind as a tag, for a row among other kinds: its mark and name, "Gap", on a tint of its color; "3 Gaps" for several rolled into one. */
export function KindTag({ group, count }: { group: StepGroup; count: number }) {
  const { name, title } = GROUPS[group];
  const color = TAG_COLOR[group];
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        flex: "none",
        pl: "5px",
        pr: "7px",
        fontSize: 11,
        fontWeight: 650,
        lineHeight: "18px",
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        color: color === "text" ? "text.primary" : `${color}.main`,
        bgcolor: (t) =>
          `color-mix(in srgb, ${color === "text" ? t.vars.palette.text.primary : t.vars.palette[color].main} ${color === "text" ? 9 : 14}%, transparent)`,
        borderRadius: "4px",
      }}
    >
      <GroupMark group={group} size={12} />
      {count > 1 ? `${count} ${title}` : name}
    </Box>
  );
}

/* ——— The bar ——— */

/*
 * While a row is pointed at or focused, the gain glows in the color
 * readiness would turn, and the bar takes that color, as it would be.
 * Without motion, the glow holds still.
 */
const glow = keyframes`
  0%, 100% { box-shadow: inset 2px 0 0 color-mix(in srgb, white 75%, transparent), 0 0 4px 1px color-mix(in srgb, var(--to) 40%, transparent); }
  50% { box-shadow: inset 2px 0 0 color-mix(in srgb, white 75%, transparent), 0 0 16px 5px color-mix(in srgb, var(--to) 75%, transparent); }
`;

const lit = {
  "& .step-fill": { bgcolor: "var(--to)" },
  "& .step-gain": {
    background: "var(--to)",
    animation: `${glow} 1.6s ease-in-out infinite`,
    "@media (prefers-reduced-motion: reduce)": {
      animation: "none",
      boxShadow: "inset 2px 0 0 color-mix(in srgb, white 75%, transparent), 0 0 12px 3px color-mix(in srgb, var(--to) 60%, transparent)",
    },
  },
  "& .step-tick-x": { bgcolor: "var(--to)", boxShadow: "0 0 8px 2px color-mix(in srgb, var(--to) 70%, transparent)" },
  "& .step-figure": { color: "var(--to)" },
};

/*
 * Readiness now and what a step would add, as a bar 0 to 100: now, solid
 * in readiness's color, and the gain carried on from it, hatched in the
 * color readiness would turn. The quarters' edges are breaks in it, and
 * the one the step would cross reaches out of it. Its row sets `--to`, the
 * color it would turn, and lights it while pointed at.
 */
function StepBar({ now, gain }: { now: number; gain: number }) {
  const at = (n: number) => `${Math.min(Math.max(n, 0), 100)}%`;
  const to = Math.min(now + gain, 100);
  const seg: SystemStyleObject<Theme> = { position: "absolute", top: 0, bottom: 0 };
  return (
    <Box
      role="img"
      aria-label={readinessMove(now, gain)}
      sx={{ position: "relative", height: 10, borderRadius: "5px", bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 8%, transparent)` }}
    >
      <Box
        aria-hidden
        className="step-gain"
        sx={{
          ...seg,
          left: at(now),
          width: `max(2px, ${at(to - now)})`,
          borderRadius: "0 5px 5px 0",
          background: "repeating-linear-gradient(-45deg, var(--to) 0 2.5px, color-mix(in srgb, var(--to) 28%, transparent) 2.5px 5.5px)",
          transition: "background 220ms, box-shadow 220ms",
        }}
      />
      <Box
        aria-hidden
        className="step-fill"
        sx={{ ...seg, left: 0, width: at(now), borderRadius: "5px 0 0 5px", bgcolor: readinessColor(now), transition: "background-color 220ms" }}
      />
      {[25, 50, 75].map((q) =>
        now < q && to >= q ? (
          <Box
            key={q}
            aria-hidden
            className="step-tick-x"
            sx={{
              position: "absolute",
              left: `calc(${q}% - 1px)`,
              width: "2px",
              top: -4,
              bottom: -4,
              borderRadius: "1px",
              bgcolor: "text.secondary",
              transition: "background-color 220ms, box-shadow 220ms",
            }}
          />
        ) : (
          <Box key={q} aria-hidden sx={{ ...seg, left: `${q}%`, width: "1.5px", bgcolor: "background.paper" }} />
        ),
      )}
    </Box>
  );
}

/* ——— A row ——— */

/* A row's link or button, made to cover the whole row, so the whole row opens it. Links within the row, such as where it is, sit above it. */
const coverSx: SystemStyleObject<Theme> = {
  "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: "6px" },
  "&:focus-visible": { outline: "none" },
  "&:focus-visible::after": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 },
};

/*
 * What a step would do, as its row's words: a link to what it's about, or,
 * for several rolled into one, a button opening them under it, and a
 * quieter line under it. `named` when a chip or the page already says where
 * it is; otherwise its words name the capability it promotes or the part it
 * rolls up. `counted` when a chip already counts the capabilities it's on,
 * so the line doesn't count them again.
 */
function StepWhat({ row, named, counted = false, open, onToggle }: { row: Row; named: boolean; counted?: boolean; open: boolean; onToggle: () => void }) {
  const { step: s, part } = row;
  const of = s.feature ?? s.area;
  const its = named || !of ? "its" : `${of.name}’s`;
  const band = s.band ? `reaches ${s.band.name}` : null;
  const quiet = (parts: (string | null | false)[]) => parts.filter(Boolean).join(" · ");
  let title: ReactNode = null;
  let href: string | null = null;
  let detail = "";
  let lead: ReactNode = null;
  if (s.kind === "close-several") {
    title = `Close ${its} ${s.steps.length} gaps`;
    detail = s.steps.map((m) => (m.gap ? plainText(m.gap.name) : "")).join(", ");
  } else if (s.kind === "answer-several") {
    title = `Answer ${its} ${s.steps.length} decisions`;
    detail = s.steps.map((m) => (m.decision ? plainText(m.decision.name) : "")).join(", ");
  } else if (s.kind === "promote-feature" || s.kind === "promote-area") {
    title = `Promote ${its} ${s.capabilities.length} capabilities`;
    detail = levelSteps(s.capabilities);
  } else if (s.kind === "promote" && s.capability && s.to) {
    lead = <LevelMove from={s.from} to={s.to} />;
    title = named ? `Reaching ${STABILITY[s.to].name}` : s.capability.name;
    href = docHref("capability", s.capability.id);
    detail = quiet(["Raises maturity", band]);
  } else if (s.kind === "close" && s.gap) {
    title = <InlineMarkdown text={s.gap.name} />;
    href = docHref("gap", s.gap.id);
    detail = quiet([
      gapKind(s.gap) === "technical-gap" ? "Technical gap" : "Product gap",
      !counted && s.capabilities.length > 1 && `on ${s.capabilities.length} capabilities`,
      band,
    ]);
  } else if (s.kind === "answer" && s.decision) {
    title = <InlineMarkdown text={s.decision.name} />;
    href = decisionHref(s.decision);
    detail = quiet(["Open decision", !counted && s.capabilities.length > 1 && `on ${s.capabilities.length} capabilities`, band]);
  }
  const titleSx: SystemStyleObject<Theme> = {
    fontSize: 14,
    fontWeight: 600,
    color: "text.primary",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  };
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 }}>
      <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
        {lead}
        {part ? (
          <Box
            component="button"
            type="button"
            aria-expanded={open}
            onClick={onToggle}
            sx={[
              titleSx,
              coverSx,
              { p: 0, border: 0, bgcolor: "transparent", font: "inherit", fontSize: 14, fontWeight: 600, textAlign: "left", cursor: "pointer", minWidth: 0 },
            ]}
          >
            {title}
          </Box>
        ) : href ? (
          <Box component="a" href={href} sx={[titleSx, coverSx]}>
            {title}
          </Box>
        ) : (
          <Box component="span" sx={{ fontSize: 14, fontWeight: 600 }}>
            {title}
          </Box>
        )}
      </Box>
      {detail ? (
        <Box component="span" sx={{ fontSize: 12.5, color: "text.secondary", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {detail}
        </Box>
      ) : null}
    </Box>
  );
}

/* How the capabilities a promotion of several promotes move, most first: "7 Prototype to Alpha, 2 Alpha to Beta". */
function levelSteps(capabilities: Capability[]): string {
  const steps = new Map<string, number>();
  for (const c of capabilities) {
    const to = nextLevel(c.stability);
    if (c.stability && to) {
      const step = `${STABILITY[c.stability].name} to ${STABILITY[to].name}`;
      steps.set(step, (steps.get(step) ?? 0) + 1);
    }
  }
  return [...steps]
    .sort((a, b) => b[1] - a[1])
    .map(([step, n]) => `${n} ${step}`)
    .join(", ");
}

/* A row's columns: where, what, the bar, the figure, and the arrow of one that opens. On a phone, where and what stack, and the bar takes its own line. */
const rowSx: SystemStyleObject<Theme> = {
  position: "relative",
  display: "grid",
  gridTemplateColumns: { xs: "minmax(0, 1fr) 52px 16px", md: "minmax(0, 1fr) 280px 52px 16px" },
  alignItems: "center",
  columnGap: 2,
  rowGap: 1,
  py: 1.25,
  px: 1.25,
  mx: -1.25,
  borderRadius: "6px",
  transition: "background-color 150ms",
  "& .step-bar": { gridColumn: { xs: "1 / -1", md: "auto" }, gridRow: { xs: 2, md: "auto" } },
  "&:hover, &:focus-within": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 5%, transparent)`, ...lit },
  "&:hover .step-open, &:focus-within .step-open": { color: "primary.main" },
  "&:hover .step-open:not(.step-opened), &:focus-within .step-open:not(.step-opened)": { transform: "translateX(3px)" },
};

/* Where a step is, as a chip linking to that doc, above the row's own link. */
function WhereLink({ where }: { where: Where }) {
  return (
    <Box
      component="a"
      href={docHref(where.kind, where.doc.id)}
      sx={{
        position: "relative",
        zIndex: 1,
        display: "inline-flex",
        maxWidth: "100%",
        minWidth: 0,
        borderRadius: "5px",
        "&:hover > span, &:focus-visible > span": { outline: "1px solid", outlineColor: "divider" },
      }}
    >
      <WhereChip where={where} />
    </Box>
  );
}

/*
 * One step's row, and, for several rolled into one, its steps under it once
 * opened. `forRef` is what the readiness is of, as a reference, or null for
 * everything showing, so its part's steps add what they add to that.
 */
function StepRow({ state, row, now, here, forRef }: { state: DocqetState; row: Row; now: number; here?: Doc; forRef: string | null }) {
  const { step, where, part } = row;
  const [open, setOpen] = useState(false);
  const shown = where.filter((w) => w.doc !== here);
  /* On more than one doc, each kind is counted rather than listed. */
  const kinds = [...new Set(shown.map((w) => w.kind))].map((kind) => ({ kind, docs: shown.filter((w) => w.kind === kind).map((w) => w.doc) }));
  const counted = shown.length > 1;
  const to = Math.min(now + step.gain, 100);
  return (
    <Box component="li">
      <Box sx={[rowSx, (t) => ({ "--to": readinessColor(to)(t) })]}>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "180px minmax(0, 1fr)" },
            alignItems: "center",
            gap: { xs: 0.75, md: 2 },
            minWidth: 0,
          }}
        >
          <Box sx={{ minWidth: 0, display: { xs: shown.length ? "flex" : "none", md: "flex" }, flexDirection: "column", alignItems: "flex-start", gap: 0.5 }}>
            {counted
              ? kinds.map((k) => <WhereCount key={k.kind} kind={k.kind} docs={k.docs} />)
              : shown.map((w) => <WhereLink key={`${w.kind}:${w.doc.id}`} where={w} />)}
          </Box>
          <StepWhat
            row={row}
            named={where.length > 0}
            counted={counted && kinds.length === 1 && kinds[0].kind === "capability" && kinds[0].docs.length === step.capabilities.length}
            open={open}
            onToggle={() => setOpen((o) => !o)}
          />
        </Box>
        <Box className="step-bar">
          <StepBar now={now} gain={step.gain} />
        </Box>
        <Tooltip title={readinessMove(now, step.gain)}>
          <Box
            component="span"
            className="step-figure"
            sx={{ fontSize: 16, fontWeight: 700, textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", transition: "color 150ms" }}
          >
            {gainText(step.gain)}
          </Box>
        </Tooltip>
        <Box component="span" aria-hidden sx={{ display: "inline-flex" }}>
          {part ? (
            <ChevronRightRoundedIcon
              className={open ? "step-open step-opened" : "step-open"}
              sx={{ fontSize: 18, color: "text.disabled", transform: open ? "rotate(90deg)" : "none", transition: "transform 150ms, color 150ms" }}
            />
          ) : null}
        </Box>
      </Box>
      {open && part ? <PartSteps state={state} forRef={forRef} part={part} group={groupOf(step)} now={now} /> : null}
    </Box>
  );
}

/*
 * A rolled-up row's steps, opened under it: its part's steps of the row's
 * kind, one level down, each adding what it adds to what `forRef` names, so
 * they read the same as the row. Only the part goes to the server, whose
 * `/status?in=` keeps every figure that of `forRef`.
 */
function PartSteps({ state, forRef, part, group, now }: { state: DocqetState; forRef: string | null; part: Where; group: StepGroup; now: number }) {
  const read = useStatusFor(state, forRef, undefined, `${part.kind}:${part.doc.id}`);
  const readiness = read.data?.readiness;
  const rows = readiness ? rowsOf(state, readiness).filter((r) => groupOf(r.step) === group) : [];
  return (
    <Box sx={{ ml: { xs: 1, md: 2 }, pl: { xs: 1.5, md: 2 }, mb: 1, borderLeft: 1, borderColor: "divider" }}>
      {!readiness ? (
        <ReadFallback read={read} what={`${part.doc.name}’s steps`} skeleton={<Skeleton variant="rounded" height={44} />} />
      ) : rows.length ? (
        <Rows state={state} rows={rows} now={now} here={part.doc} forRef={forRef} />
      ) : (
        <Box component="p" sx={{ m: 0, py: 1, fontSize: 13, color: "text.secondary" }}>
          Nothing in it would raise readiness now.
        </Box>
      )}
    </Box>
  );
}

/* ——— Sections ——— */

/* A list of steps, its links in the text's color. */
const listSx: SystemStyleObject<Theme> = { display: "flex", flexDirection: "column", gap: 1.5, fontSize: 13.5 };

/* The quarters over a section's bars, where there's room for them. */
function Quarters() {
  return (
    <Box
      aria-hidden
      sx={{
        display: { xs: "none", md: "grid" },
        width: 280,
        gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
        fontSize: 10.5,
        fontWeight: 650,
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        color: "text.secondary",
      }}
    >
      <span>Unready</span>
      <span>Partial</span>
      <span>Viable</span>
      <span>Ready</span>
    </Box>
  );
}

/* Rows of steps, most first, those adding under 1% folded away when bigger ones show. */
function Rows({ state, rows, now, here, forRef }: { state: DocqetState; rows: Row[]; now: number; here?: Doc; forRef: string | null }) {
  const big = rows.filter((r) => r.step.gain >= 1);
  const shown = big.length ? big : rows;
  const rest = big.length ? rows.filter((r) => r.step.gain < 1) : [];
  const row = (r: Row) => <StepRow key={keyOf(r.step)} state={state} row={r} now={now} here={here} forRef={forRef} />;
  return (
    <>
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
        {shown.map(row)}
      </Box>
      {rest.length ? (
        <Box component="details" sx={{ borderTop: 1, borderColor: "divider", py: 0.75 }}>
          <Box component="summary" sx={{ cursor: "pointer", fontSize: 12.5, color: "text.secondary", py: 0.5 }}>
            {plural(rest.length, "smaller step", "smaller steps")}, under 1% each
          </Box>
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
            {rest.map(row)}
          </Box>
        </Box>
      ) : null}
    </>
  );
}

/* One kind's steps, under its name and how many there are. */
function GroupSection({
  state,
  group,
  rows,
  now,
  here,
  forRef,
}: {
  state: DocqetState;
  group: StepGroup;
  rows: Row[];
  now: number;
  here?: Doc;
  forRef: string | null;
}) {
  const { title, one, many } = GROUPS[group];
  const count = rows.reduce((n, r) => n + countOf(r.step), 0);
  return (
    <Box
      component="section"
      aria-label={title}
      sx={{ border: 1, borderColor: "divider", borderRadius: "8px", bgcolor: "background.paper", px: 2.5, pt: 1.5, pb: 0.75 }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, pb: 1, borderBottom: 1, borderColor: "divider" }}>
        <GroupMark group={group} />
        <Box component="h3" sx={{ m: 0, fontSize: 14, fontWeight: 650 }}>
          {title}
        </Box>
        <Tooltip title={plural(count, one, many)}>
          <Box
            component="span"
            sx={{
              fontSize: 12,
              fontWeight: 600,
              color: "text.secondary",
              bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 7%, transparent)`,
              borderRadius: 999,
              px: 1,
            }}
          >
            {count}
          </Box>
        </Tooltip>
        <Box sx={{ ml: "auto", display: "flex", gap: 2, mr: "84px" }}>
          <Quarters />
        </Box>
      </Box>
      <Rows state={state} rows={rows} now={now} here={here} forRef={forRef} />
    </Box>
  );
}

/*
 * A readiness's steps, by kind, each kind's section ordered by the most
 * its biggest step adds. `forRef` is what the readiness is of, as a
 * reference, or null for everything showing, so a rolled-up row's steps,
 * opened under it, add what they add to that; `here` is the doc a page is
 * about, which a row needn't name. With none, a line saying so, and never
 * that anything is done.
 */
export function StepSections({ state, readiness, forRef, here }: { state: DocqetState; readiness: Readiness; forRef: string | null; here?: Doc }) {
  const lineSx: SystemStyleObject<Theme> = { m: 0, fontSize: 13.5, color: "text.secondary" };
  if (readiness.percent === null)
    return (
      <Box component="p" sx={lineSx}>
        Nothing started yet, so there&rsquo;s no readiness to raise.
      </Box>
    );
  const rows = rowsOf(state, readiness);
  if (!rows.length)
    return (
      <Box component="p" sx={lineSx}>
        Nothing written down would raise its readiness now.
      </Box>
    );
  const groups = (["gap", "promotion", "decision"] as StepGroup[])
    .map((g) => ({ group: g, rows: rows.filter((r) => groupOf(r.step) === g) }))
    .filter((g) => g.rows.length)
    .sort((a, b) => b.rows[0].step.gain - a.rows[0].step.gain);
  return (
    <Box sx={listSx}>
      {groups.map((g) => (
        <GroupSection key={g.group} state={state} group={g.group} rows={g.rows} now={readiness.percent!} here={here} forRef={forRef} />
      ))}
    </Box>
  );
}

/*
 * A step's row trimmed to a narrow space, such as the map's peek, where
 * kinds are mixed: only what's needed to choose between them. Its kind's
 * tag and what it's about, on one line: the capability it promotes, and the
 * level it would reach, the gap or decision, or the part it rolls up. Under
 * them, the bar of readiness with what it would add, the figure beside it,
 * and the arrow of one that opens. The rest, such as where a gap is and
 * which quarter it would reach, shows when it's pointed at. It lights the
 * same way while pointed at.
 */
const compactRowSx: SystemStyleObject<Theme> = {
  position: "relative",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 44px 16px",
  alignItems: "center",
  columnGap: 1.25,
  rowGap: 0.75,
  py: 1,
  px: 1,
  mx: -1,
  borderRadius: "6px",
  transition: "background-color 150ms",
  "& > .step-head": { gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 1, minWidth: 0 },
  "&:hover, &:focus-within": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 5%, transparent)`, ...lit },
  "&:hover .step-open, &:focus-within .step-open": { color: "primary.main", transform: "translateX(3px)" },
};

/* What a compact row is about, where it leads, the level a promotion would reach, and the rest, in words, for when it's pointed at. */
function compactWhat(row: Row, opens: string | null, here?: Doc): { name: ReactNode; href: string | null; to: Level | null; more: string } {
  const { step: s, where } = row;
  const shown = where.filter((w) => w.doc !== here);
  const on = shown.length ? `on ${shown.map((w) => w.doc.name).join(", ")}` : null;
  const band = s.band ? `reaches ${s.band.name}` : null;
  const many = s.capabilities.length > 1 ? `on ${s.capabilities.length} capabilities` : null;
  const more = (parts: (string | null)[]) => parts.filter(Boolean).join(" · ");
  if (s.kind === "promote" && s.capability && s.to) {
    const self = s.capability.id === here?.id;
    return {
      name: self ? `Reaching ${STABILITY[s.to].name}` : s.capability.name,
      href: docHref("capability", s.capability.id),
      to: self ? null : s.to,
      more: more([s.from ? `${STABILITY[s.from].name} to ${STABILITY[s.to].name}` : null, "raises maturity", band]),
    };
  }
  if (s.kind === "close" && s.gap)
    return {
      name: <InlineMarkdown text={s.gap.name} />,
      href: docHref("gap", s.gap.id),
      to: null,
      more: more([gapKind(s.gap) === "technical-gap" ? "Technical gap" : "Product gap", on, many, band]),
    };
  if (s.kind === "answer" && s.decision) {
    return {
      name: <InlineMarkdown text={s.decision.name} />,
      href: decisionHref(s.decision),
      to: null,
      more: more(["Open decision", on, many, band]),
    };
  }
  const of = where[0]?.doc ?? s.feature ?? s.area;
  const each =
    s.kind === "promote-feature" || s.kind === "promote-area"
      ? levelSteps(s.capabilities)
      : s.steps.map((m) => plainText(m.gap?.name ?? m.decision?.name ?? "")).join(", ");
  return { name: of?.name ?? "", href: opens, to: null, more: more([each, band]) };
}

function CompactStepRow({ row, now, here, opens }: { row: Row; now: number; here?: Doc; opens: string | null }) {
  const { step } = row;
  const to = Math.min(now + step.gain, 100);
  const what = compactWhat(row, opens, here);
  const nameSx: SystemStyleObject<Theme> = {
    minWidth: 0,
    fontSize: 13.5,
    fontWeight: 600,
    color: "text.primary",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  };
  return (
    <Box component="li" sx={[compactRowSx, (t) => ({ "--to": readinessColor(to)(t) })]}>
      <Tooltip title={what.more || undefined}>
        <Box className="step-head">
          <KindTag group={groupOf(step)} count={countOf(step)} />
          {what.href ? (
            <Box
              component="a"
              href={what.href}
              sx={{
                ...nameSx,
                ...coverSx,
              }}
            >
              {what.name}
              {what.more ? (
                <Box component="span" sx={visuallyHiddenSx}>
                  {`, ${what.more}`}
                </Box>
              ) : null}
            </Box>
          ) : (
            <Box component="span" sx={nameSx}>
              {what.name}
            </Box>
          )}
          {what.to ? (
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "4px", flex: "none" }}>
              <EastRoundedIcon aria-hidden sx={{ fontSize: 12, color: "text.secondary" }} />
              <LevelMark level={what.to} />
            </Box>
          ) : null}
        </Box>
      </Tooltip>
      <StepBar now={now} gain={step.gain} />
      <Tooltip title={readinessMove(now, step.gain)}>
        <Box
          component="span"
          className="step-figure"
          sx={{ fontSize: 14, fontWeight: 700, textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", transition: "color 150ms" }}
        >
          {gainText(step.gain)}
        </Box>
      </Tooltip>
      <Box component="span" aria-hidden sx={{ display: "inline-flex" }}>
        {row.part && opens ? (
          <ChevronRightRoundedIcon className="step-open" sx={{ fontSize: 18, color: "text.disabled", transition: "transform 150ms, color 150ms" }} />
        ) : null}
      </Box>
    </Box>
  );
}

/*
 * The few biggest steps, rolled up as everywhere else, for a narrow space
 * such as the map's peek, most first, whatever their kind, each row as
 * CompactStepRow draws it. `here` as for StepSections. Its page lists them
 * all, by kind, and `opens` is where, which a rolled-up row leads to, to be
 * opened there. With none, a line saying so, and never that anything is
 * done.
 */
export function StepRows({
  state,
  readiness,
  here,
  opens,
  limit = 3,
}: {
  state: DocqetState;
  readiness: Readiness;
  here?: Doc;
  opens: string;
  limit?: number;
}) {
  const lineSx: SystemStyleObject<Theme> = { m: 0, fontSize: 13, color: "text.secondary" };
  if (readiness.percent === null)
    return (
      <Box component="p" sx={lineSx}>
        Nothing started yet, so there&rsquo;s no readiness to raise.
      </Box>
    );
  const rows = rowsOf(state, readiness).slice(0, limit);
  if (!rows.length)
    return (
      <Box component="p" sx={lineSx}>
        Nothing written down would raise its readiness now.
      </Box>
    );
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none", display: "flex", flexDirection: "column", fontSize: 13.5 }}>
      {rows.map((r) => (
        <CompactStepRow key={keyOf(r.step)} row={r} now={readiness.percent!} here={here} opens={opens} />
      ))}
    </Box>
  );
}

/* What a list of steps shows. */
export const STEPS_NOTE =
  "What would raise readiness, by kind, most first. Where a part has more than one of a kind, they're one row: open it to see each. The bar is readiness now, with what the step would add hatched on its end. What's worth doing is yours to judge.";

/* The Steps tab: every step, by kind. */
export function StepsList({ state, readiness, forRef, here }: { state: DocqetState; readiness: Readiness; forRef: string | null; here?: Doc }) {
  return (
    <Section title="Steps" term="step" note={STEPS_NOTE}>
      <StepSections state={state} readiness={readiness} forRef={forRef} here={here} />
    </Section>
  );
}

/* ——— Figures ——— */

/*
 * Steps as a figure, in a table's cell or a tile: what the step that would
 * add most adds, "+14%"; a quiet dash with none, never "done".
 */
export function StepsFigure({ readiness }: { readiness: Readiness }) {
  const top = bestStep(readiness);
  if (!top)
    return (
      <Box component="span" sx={{ color: "text.disabled" }} aria-label="No steps">
        —
      </Box>
    );
  return (
    <Tooltip title={`Most from ${stepWords(top)}`}>
      <Box component="strong" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", color: "text.primary", whiteSpace: "nowrap" }}>
        {gainText(top.gain)}
      </Box>
    </Tooltip>
  );
}

/* ——— In a popover ——— */

/*
 * One step as a figure's popover shows it, what lifts the figure most, drawn
 * as a small step row: its kind's tag and a promotion's move, what it's
 * about, and `figure`, what it would do to the figure, with `caption` under
 * it where that figure isn't readiness. It opens what it's about, or, for
 * several rolled into one, `opens`, where they're listed; in a popover that
 * can't be clicked, it's plain. `links` true makes it a link wherever it
 * shows, such as in a page's Next step card.
 */
export function StepLift({
  step: s,
  figure,
  caption,
  opens,
  links: always = false,
}: {
  step: Step;
  figure: string;
  caption?: string;
  opens: string | null;
  links?: boolean;
}) {
  const inPopover = usePopoverLinks();
  const links = always || inPopover;
  const of = s.feature ?? s.area;
  const its = of ? `${of.name}’s` : "its";
  let name: ReactNode;
  let href = opens;
  if (s.kind === "promote" && s.capability) {
    name = s.capability.name;
    href = docHref("capability", s.capability.id);
  } else if (s.kind === "close" && s.gap) {
    name = <InlineMarkdown text={s.gap.name} />;
    href = docHref("gap", s.gap.id);
  } else if (s.kind === "answer" && s.decision) {
    name = <InlineMarkdown text={s.decision.name} />;
    href = decisionHref(s.decision);
  } else if (s.kind === "close-several") name = `Close ${its} ${s.steps.length} gaps`;
  else if (s.kind === "answer-several") name = `Answer ${its} ${s.steps.length} decisions`;
  else name = `Promote ${its} ${s.capabilities.length} capabilities`;
  const linked = links && href ? href : null;
  return (
    <Box
      component={linked ? "a" : "div"}
      href={linked ?? undefined}
      sx={{
        mt: 0.5,
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr) auto auto",
        columnGap: 1.25,
        rowGap: 0.5,
        alignItems: "center",
        px: 1.25,
        py: 1,
        borderRadius: "8px",
        color: "text.primary",
        textDecoration: "none",
        bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 5%, transparent)`,
        transition: "background-color 150ms",
        "&:hover": linked ? { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 9%, transparent)` } : undefined,
        "&:hover .step-open": { color: "primary.main", transform: "translateX(2px)" },
      }}
    >
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", minWidth: 0 }}>
        <KindTag group={groupOf(s)} count={countOf(s)} />
        {s.kind === "promote" && s.to ? <LevelMove from={s.from} to={s.to} /> : null}
      </Box>
      <Box sx={{ gridColumn: 2, gridRow: "1 / 3", textAlign: "right", lineHeight: 1.2 }}>
        <Box sx={{ fontSize: "1.15em", fontWeight: 700, color: "ready.high", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{figure}</Box>
        {caption ? <Box sx={{ fontSize: "0.8em", color: "text.secondary" }}>{caption}</Box> : null}
      </Box>
      <Box sx={{ gridColumn: 3, gridRow: "1 / 3", display: "inline-flex" }} aria-hidden>
        {linked ? (
          <ChevronRightRoundedIcon className="step-open" sx={{ fontSize: 18, color: "text.disabled", transition: "transform 150ms, color 150ms" }} />
        ) : null}
      </Box>
      <Box sx={{ gridColumn: 1, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</Box>
    </Box>
  );
}
