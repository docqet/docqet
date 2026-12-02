// docqet:implements capability:view-readiness capability:work-out-maturity capability:roll-up-exposure
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { InlineMarkdown } from "../markdown/Markdown";
import { RISK_BAND_COLORS } from "../risk/RiskRing";
import { ReadinessMark } from "../Readiness";
import { CapabilityStability } from "../CapabilityLabel";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import { StabilityTrack } from "../stability/StabilityTrack";
import { MATURITY_LEVELS } from "../maturity/maturity";
import { decisionHref } from "../Fields";
import { Term } from "../term/Term";
import type { TermId } from "../term/terms";
import { Stat } from "../shell/layout";
import { STEPS_TAB, gainText, stepWords } from "../steps/Steps";
import { docHref } from "../../routes";
import {
  RISK_BANDS,
  exposureText,
  isExposed,
  type Capability,
  type CapabilityLevel,
  type ExposedTo,
  type Exposure,
  type Readiness,
  type Step,
} from "../../state";
import { plural } from "../names";
import { tabHref } from "./DocPage";

/*
 * Where something stands, and why, the same on every page that has a
 * readiness: in its header, readiness, saying in words how far along its
 * capabilities are, and beside it the cards its kind needs, such as what
 * drags readiness most and the step that would raise it most. On its "Why it
 * stands here" tab, a part apiece saying why, which readiness links to. The
 * header says what; the parts say what's behind it, so neither repeats the
 * other.
 */

/* The tab that says why something stands where it does, after the tabs listing what's under it. */
export const WHY_TAB = { id: "why", label: "Why it stands here" } as const;

/* Where each part of why is, for the header's figures to link to. */
export const WHY_IDS = { readiness: "why-readiness", maturity: "why-maturity", stability: "why-stability", exposure: "why-exposure" } as const;
export type WhyPartId = keyof typeof WHY_IDS;

/*
 * A link to one part of why: on the why tab, the part itself; on any other,
 * the why tab, scrolled to it.
 */
export const whyHref = (onWhyTab: boolean, part: WhyPartId) => (onWhyTab ? `#${WHY_IDS[part]}` : `${tabHref(WHY_TAB.id)}#${WHY_IDS[part]}`);

/*
 * How far along some capabilities are, in words: how many, at which levels,
 * and how many aren't started, such as "8 capabilities: 6 Prototype, 2 not
 * started", or "7 capabilities, all Prototype".
 */
export function levelsText(levels: CapabilityLevel[]): string {
  const n = levels.length;
  if (!n) return "No capabilities yet";
  const counts = [
    ...STABILITY_LEVEL_IDS.map((id) => ({ n: levels.filter((l) => l === id).length, name: STABILITY[id].name })),
    { n: levels.filter((l) => !l).length, name: "not started" },
  ].filter((c) => c.n);
  const all = plural(n, "capability", "capabilities");
  if (counts.length === 1) return n === 1 ? `1 capability, ${counts[0].name}` : `${all}, all ${counts[0].name}`;
  return `${all}: ${counts.map((c) => `${c.n} ${c.name}`).join(", ")}`;
}

/* What some capabilities' exposure comes from most: the capability that adds most, and its riskiest gap or decision. */
export const exposureCause = (exposure: Exposure): ExposedTo | null => exposure.exposedTo[0] ?? null;

/* What a capability is exposed to, in plain text. */
export const causeName = (cause: ExposedTo) => (cause.gap ? cause.gap.name : cause.decision!.name);

/* Where what a capability is exposed to is, its page. */
export const causeHref = (cause: ExposedTo) => (cause.gap ? docHref("gap", cause.gap.id) : decisionHref(cause.decision!));

/*
 * Readiness as a header figure: its pie, and how far along its capabilities
 * are, from `readiness.levels`. `levels` false leaves that out, for one
 * capability, whose level has a figure of its own.
 */
export function ReadinessFigure({ readiness, of, href, levels = true }: { readiness: Readiness; of: string; href: string; levels?: boolean }) {
  return (
    <Stat
      label="Readiness"
      term="readiness"
      value={readiness.percent === null ? "Not started" : <ReadinessMark readiness={readiness} of={of} inButton />}
      note={levels ? levelsText(readiness.levels) : readiness.percent === null ? "Drafts don't count" : undefined}
      href={href}
    />
  );
}

/*
 * What drags readiness most, as a header figure: the gap or decision that
 * exposes it most, by name, saying what it's on and the exposure it costs,
 * linking to its own page. With nothing started it says so, quietly; with
 * nothing open that counts, it's lit as fine. `own` says it's one
 * capability's, so the capability isn't named. `label` names it for a page
 * where it's a risk to something, such as a constraint.
 */
export function DragFigure({
  readiness,
  exposure,
  whyHref: why,
  own = false,
  label = "Biggest drag",
}: {
  readiness: Readiness;
  exposure: Exposure;
  whyHref: string;
  own?: boolean;
  label?: string;
}) {
  const exposed = isExposed(exposure, readiness.gaps, readiness.decisions);
  const cause = exposureCause(exposure);
  if (readiness.percent === null) return <Stat label={label} term="exposure" value="Not started" note="Nothing started yet, so nothing drags it" href={why} />;
  if (!exposed || !cause) return <Stat label={label} term="exposure" value="Nothing open" tone="ok" note="No gaps or rated decisions on it" href={why} />;
  return (
    <Stat
      label={label}
      term="exposure"
      value={
        <span className="stat-name">
          <InlineMarkdown text={causeName(cause)} />
        </span>
      }
      note={
        <>
          {cause.gap ? "Gap" : "Decision"}
          {own ? "" : ` on ${cause.capability.name}`} · costs {exposureText(exposure.percent ?? 0)} exposure
          {exposure.band ? `, ${exposure.band.name}` : ""}
          {cause.tied ? " · tied with another" : ""}
        </>
      }
      href={causeHref(cause)}
    />
  );
}

/*
 * The step that would raise readiness most, as a header figure: what it
 * adds, and what it is, linking to the steps. With nothing started, the
 * first thing to start, `start`, if there is one.
 */
export function NextStepFigure({ readiness, start }: { readiness: Readiness; start?: string }) {
  const best = readiness.steps[0] ?? null;
  const steps = tabHref(STEPS_TAB);
  if (readiness.percent === null)
    return <Stat label="Next step" term="step" value="Start it" note={start ? `Nothing is started: start ${start}` : "Nothing is started yet"} href={steps} />;
  if (!best) return <Stat label="Next step" term="step" value="None" note="Nothing written down would raise it now" href={steps} />;
  return <Stat label="Next step" term="step" value={gainText(best.gain)} note={stepWords(best)} href={steps} />;
}

/* The section that holds why, on the why tab. */
export function WhySection({ children }: { children: ReactNode }) {
  return (
    <Box component="section" sx={{ mb: 4 }}>
      <Box component="h2" sx={{ mb: 1.5, fontSize: 16, fontWeight: "bold", letterSpacing: "-0.01em" }}>
        Why it stands where it does
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.5, "& > .wide": { gridColumn: "1 / -1" } }}>{children}</Box>
    </Box>
  );
}

/* One part of why: a card with its name, and why. `wide` takes the whole row. */
export function WhyPart({ part, term, label, wide = false, children }: { part: WhyPartId; term: TermId; label: string; wide?: boolean; children: ReactNode }) {
  return (
    <Box id={WHY_IDS[part]} component="article" className={wide ? "wide" : undefined} sx={partSx}>
      <Box component="h3" sx={{ typography: "overline", color: "text.disabled" }}>
        <Term id={term}>{label}</Term>
      </Box>
      {children}
    </Box>
  );
}

/* Why readiness is what it is: the sum, its two figures linking to their parts, and the step that would raise it most. */
export function ReadinessWhy({ readiness, best, maturityPart = "maturity" }: { readiness: Readiness; best: Step | null; maturityPart?: WhyPartId }) {
  return (
    <WhyPart part="readiness" term="readiness" label="Readiness">
      {readiness.percent === null ? (
        <p>Nothing in it is started, so it has no readiness. Drafts don&rsquo;t count.</p>
      ) : (
        <>
          <Box component="p" sx={formulaSx}>
            <a href={`#${WHY_IDS[maturityPart]}`}>{Math.round(readiness.maturity ?? 0)}% mature</a> × (1 &minus;{" "}
            <a href={`#${WHY_IDS.exposure}`}>{exposureText(readiness.exposure.percent ?? 0)} exposure</a>) = {readiness.percent}%
          </Box>
          <p>
            How far along the work is, less what&rsquo;s open on it puts at stake.{" "}
            {best ? (
              <>
                Most would come from <a href={tabHref(STEPS_TAB)}>{stepWords(best)}</a>, adding {Math.round(best.gain)}%.
              </>
            ) : (
              "Nothing written down would raise it now."
            )}
          </p>
        </>
      )}
    </WhyPart>
  );
}

/*
 * Why some capabilities are as mature as they are: how many are at each
 * level, what each level scores and weighs, and each capability by name,
 * lowest first, since those hold it down. `note` says what the page's own
 * maturity counts, where that isn't its capabilities, such as an area's.
 */
export function MaturityWhy({ capabilities, note }: { capabilities: Capability[]; note?: ReactNode }) {
  const started = capabilities.filter((c) => c.stability);
  const drafts = capabilities.length - started.length;
  return (
    <WhyPart part="maturity" term="maturity" label="Maturity">
      <p>
        {note ?? "Each started capability scores by its level, and counts by its weight, so what's stable counts most."}
        {drafts ? ` ${drafts === 1 ? "One draft doesn't" : `${drafts} drafts don't`} count.` : ""}
      </p>
      <Box component="ul" sx={levelRowsSx}>
        {STABILITY_LEVEL_IDS.map((level) => {
          const at = started.filter((c) => c.stability === level);
          if (!at.length) return null;
          const { score, weight } = MATURITY_LEVELS[level];
          return (
            <li key={level}>
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, fontWeight: 600, color: `stability.${level}` }}>
                <StabilityTrack level={level} />
                {STABILITY[level].name}
              </Box>
              <Box component="span" sx={{ color: "text.secondary", fontSize: 12.5 }}>
                {at.length} · scores {score}%, weighs {weight}
              </Box>
              <Box component="span" sx={{ gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: "2px 12px", fontSize: 13 }}>
                {at.map((c) => (
                  <a key={c.id} href={docHref("capability", c.id)}>
                    {c.name}
                  </a>
                ))}
              </Box>
            </li>
          );
        })}
      </Box>
    </WhyPart>
  );
}

/*
 * Why some capabilities are as exposed as they are: each capability that's
 * exposed to anything, adding most first, with its riskiest gap or
 * decision, what it's on, and its share of the most it could be exposed
 * to. They count by their level's weight, GA most, so a share on GA adds
 * more than the same share on a Prototype.
 */
export function ExposureWhy({ readiness, exposure }: { readiness: Readiness; exposure: Exposure }) {
  const exposed = isExposed(exposure, readiness.gaps, readiness.decisions);
  return (
    <WhyPart part="exposure" term="exposure" label="Exposure" wide>
      {!exposed ? (
        <p>{readiness.percent === null ? "Nothing in it is started, so nothing is exposed." : "Nothing open on it counts: no gaps, and no rated decisions."}</p>
      ) : (
        <>
          <p>
            Each capability is exposed to its riskiest gap or decision, as a share of the most its level could be exposed to. They count by their level&rsquo;s
            weight, GA most, so the first here adds most. Closing or answering a capability&rsquo;s riskiest lowers it to the next riskiest on that capability.
          </p>
          <Box component="ul" sx={rowsSx}>
            {exposure.exposedTo.map((x, i) => (
              <Box component="li" key={x.capability.id} className={i === 0 ? "drives" : undefined}>
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
                    <Box component="a" href={docHref("capability", x.capability.id)} sx={nameLinkSx}>
                      {x.capability.name}
                    </Box>
                    <CapabilityStability level={x.capability.stability} name={x.capability.name} focusable={false} />
                    {i === 0 ? (
                      <Box component="span" sx={drivesTagSx}>
                        Adds most
                      </Box>
                    ) : null}
                  </Box>
                  <Box sx={{ mt: "2px", fontSize: 12.5, color: "text.secondary" }}>
                    {x.gap ? "Gap" : "Decision"}:{" "}
                    <a href={causeHref(x)}>
                      <InlineMarkdown text={causeName(x)} />
                    </a>
                    {x.tied ? " · tied with another" : ""}
                  </Box>
                </Box>
                <ShareBar percent={x.percent} />
                <Box component="span" sx={{ fontVariantNumeric: "tabular-nums", fontWeight: i === 0 ? 700 : 500, textAlign: "right" }}>
                  {exposureText(x.percent)}
                </Box>
              </Box>
            ))}
          </Box>
        </>
      )}
    </WhyPart>
  );
}

/* A share of the most, filled in the color of the exposure band it falls in. */
export function ShareBar({ percent }: { percent: number }) {
  const band = [...RISK_BANDS].reverse().find((b) => percent >= b.from) ?? RISK_BANDS[0];
  return (
    <Box component="span" aria-hidden sx={{ position: "relative", height: 6, borderRadius: 3, bgcolor: "divider", overflow: "hidden" }}>
      <Box component="span" sx={{ position: "absolute", inset: 0, width: `${Math.min(100, percent)}%`, bgcolor: RISK_BAND_COLORS[band.id], borderRadius: 3 }} />
    </Box>
  );
}

export const partSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  gap: 1,
  px: 2.25,
  py: 1.75,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "12px",
  scrollMarginTop: 16,
  fontSize: 14,
  lineHeight: 1.55,
  "& > p": { color: "text.secondary" },
  "& a": { color: "primary.main", textDecoration: "none" },
  "&:target": { borderColor: "primary.main" },
};

export const formulaSx: SystemStyleObject<Theme> = { color: "text.primary !important", fontWeight: 600, fontVariantNumeric: "tabular-nums" };

const nameLinkSx: SystemStyleObject<Theme> = {
  fontWeight: 600,
  color: "inherit !important",
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
  "&:hover": { color: "primary.main !important" },
};

/* Rows of a breakdown: what, a share bar, and the share, the first lit as what adds most. */
export const rowsSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  mx: -1,
  "& > li": {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(80px, 160px) 44px",
    alignItems: "center",
    columnGap: 1.5,
    px: 1,
    py: 1,
    borderRadius: "8px",
    borderBottom: 1,
    borderColor: "divider",
  },
  "& > li:last-of-type": { borderBottom: 0 },
  "& > li.drives": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 9%, transparent)`, borderColor: "transparent" },
};

export const drivesTagSx: SystemStyleObject<Theme> = {
  flex: "none",
  px: 0.75,
  py: "1px",
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.02em",
  textTransform: "uppercase",
  color: "warning.main",
  border: 1,
  borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 40%, transparent)`,
  borderRadius: "4px",
};

const levelRowsSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  "& > li": {
    display: "grid",
    gridTemplateColumns: "auto 1fr",
    alignItems: "center",
    columnGap: 1.5,
    rowGap: 0.5,
    py: 1,
    borderBottom: 1,
    borderColor: "divider",
  },
  "& > li:last-of-type": { borderBottom: 0 },
};
