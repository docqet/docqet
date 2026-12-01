// docqet:implements capability:readiness
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { InlineMarkdown } from "../markdown/Markdown";
import { RISK_BAND_COLORS } from "../risk/RiskRing";
import { ExposureMark } from "../risk/RiskScore";
import { ReadinessMark } from "../Readiness";
import { CapabilityStability } from "../CapabilityLabel";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import { StabilityTrack } from "../stability/StabilityTrack";
import { MATURITY_LEVELS } from "../maturity/maturity";
import { decisionHref } from "../Fields";
import { Term } from "../term/Term";
import type { TermId } from "../term/terms";
import { Stat } from "../shell/layout";
import { STEPS_TAB, stepWords } from "../steps/Steps";
import { docHref } from "../../routes";
import { RISK_BANDS, exposureText, isExposed, type Capability, type ExposedTo, type Exposure, type Readiness, type Step } from "../../state";
import { tabHref } from "./DocPage";

/*
 * Where something stands, and why, the same on every page that has a
 * readiness: three figures in its header, readiness and the two it's worked
 * out from, each saying in a few words what causes it, and on its first tab
 * a part apiece saying why, which each figure links to. The figures aren't
 * repeated there: the header has them, and the parts say what's behind them.
 */

/* Where each part of why is, for the header's figures to link to. */
export const WHY_IDS = { readiness: "why-readiness", maturity: "why-maturity", stability: "why-stability", exposure: "why-exposure" } as const;
export type WhyPartId = keyof typeof WHY_IDS;

/*
 * A link to one part of why: on the first tab, the part itself; on any
 * other, the first tab, scrolled to it.
 */
export const whyHref = (onFirstTab: boolean, part: WhyPartId) => (onFirstTab ? `#${WHY_IDS[part]}` : `${tabHref("overview")}#${WHY_IDS[part]}`);

/* What some capabilities' exposure comes from most: the capability that adds most, and its riskiest gap or decision. */
export const exposureCause = (exposure: Exposure): ExposedTo | null => exposure.exposedTo[0] ?? null;

/* What a capability is exposed to, in plain text. */
export const causeName = (cause: ExposedTo) => (cause.gap ? cause.gap.name : cause.decision!.decision.question);

/* Where what a capability is exposed to is, its page. */
export const causeHref = (cause: ExposedTo) => (cause.gap ? docHref("gap", cause.gap.id) : decisionHref(cause.decision!));

/* Readiness as a header figure: its pie, and that it's maturity less exposure. */
export function ReadinessFigure({ readiness, of, href }: { readiness: Readiness; of: string; href: string }) {
  return (
    <Stat
      label="Readiness"
      term="readiness"
      value={readiness.percent === null ? "Not started" : <ReadinessMark readiness={readiness} of={of} inButton />}
      note={
        readiness.percent === null
          ? "Drafts don't count"
          : `${Math.round(readiness.maturity ?? 0)}% mature, less ${exposureText(readiness.exposure.percent ?? 0)} exposure`
      }
      href={href}
    />
  );
}

/*
 * Exposure as a header figure: its ring and band, and what it comes from
 * most, a capability's riskiest gap or decision. `own` says it's one
 * capability's, so the capability isn't named.
 */
export function ExposureFigure({
  readiness,
  exposure,
  of,
  href,
  own = false,
}: {
  readiness: Readiness;
  exposure: Exposure;
  of: string;
  href: string;
  own?: boolean;
}) {
  const exposed = isExposed(exposure, readiness.gaps, readiness.decisions);
  const cause = exposureCause(exposure);
  return (
    <Stat
      label="Exposure"
      term="exposure"
      value={exposed ? <ExposureMark exposure={exposure} risk={readiness.gaps} decisions={readiness.decisions} of={of} named inButton /> : "None"}
      tone={exposed ? undefined : "ok"}
      note={
        exposed && cause ? (
          <>
            {own ? "From " : `Most from ${cause.capability.name}: `}
            <InlineMarkdown text={causeName(cause)} />
            {own && cause.tied ? ", tied with another" : ""}
          </>
        ) : readiness.percent === null ? (
          "Nothing started yet"
        ) : (
          "No gaps or rated decisions"
        )
      }
      href={href}
    />
  );
}

/* The section that holds why, on a page's first tab. */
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
