import type { Theme } from "@mui/material/styles";
import type { CapabilityLevel, Readiness } from "../../state";
import { DetailsCard } from "./DetailsPopover";
import { AddsUp, FigureHero, FigureMeaning, FigureTop, LiftHead, MadeOf, WorkingsLink, hatchedUnmet, stepsHrefOf, type FigureOf } from "./FigureParts";
import { fromNote } from "./ReadinessDetails";
import { CapabilitiesRow, UnmetRow } from "./MadeOfRows";
import { MATURITY_BANDS, clampMaturity, maturityBand } from "../maturity/maturity";
import { RingGlyph } from "../maturity/RingGlyph";
import { StepLift, bestStepBy, stepCount } from "../steps/Steps";
import { plural } from "../names";
import { FromGuide } from "../guide/FromGuide";
import { defines } from "../../guide";

export type MaturityDetailsProps = {
  /** What it earns, 0 to 100; anything outside is clamped, and fractions rounded. */
  progress: number;
  /** What its levels alone would give, with every outcome they expect met, where it's known. */
  declared?: number | null;
  /** What it's the maturity of: a feature, an area, a project, a persona, and so on. */
  of: FigureOf;
  /** How many started capabilities it's worked out from. */
  count?: number;
  /** Which capabilities it counts, by how they relate to what it's of, as readiness's popover says it: "Theo uses". */
  from?: string;
  /** What it's worked out from, for its spread: each capability's level, null for a draft. */
  spread?: CapabilityLevel[];
  /** Its readiness, where it's known, for the step that would lift maturity most. */
  readiness?: Readiness;
};

/*
 * How mature something made of capabilities is, laid out as readiness's
 * popover is: what it's of, as a tag; its ring, percentage and band; what
 * the band means and what maturity is; how it adds up from 100%, under the
 * bracket of what its levels declare, short of GA and outcomes unmet; what
 * it's made of, its capabilities by level; the step that would lift it
 * most, by what it adds to maturity; and where how it's worked out is
 * explained. Maturity is always drawn as the ring, never as a bar of its
 * own. It's the content of MaturityRing's popover.
 */
export function MaturityDetails({ progress, declared, of, count, from, spread, readiness }: MaturityDetailsProps) {
  const value = clampMaturity(progress);
  const band = maturityBand(value);
  const tone = (t: Theme) => t.vars.palette.stability[band];
  const levels = declared ?? null;
  const step = readiness ? bestStepBy(readiness, (s) => s.maturity - (readiness.maturity ?? progress)) : null;
  const gain = step && readiness ? step.maturity - (readiness.maturity ?? progress) : 0;
  const steps = stepsHrefOf(of);
  return (
    <DetailsCard card width={300}>
      <FigureTop concept="Maturity" of={of} />
      <FigureHero
        glyph={<RingGlyph progress={value} size={44} />}
        figure={`${value}%`}
        band={MATURITY_BANDS[band]}
        tone={tone}
        note={count === undefined ? null : fromNote(count, from)}
      />
      {/* What the band tells whoever is looking, and what maturity is, both from the guide. */}
      <FigureMeaning
        says={<FromGuide of={`maturity-band/${band}`}>{(w) => [w.summary, w.expanded].filter(Boolean).join(" ")}</FromGuide>}
        means={<FromGuide of="maturity">{(w) => defines("Maturity", w.summary)}</FromGuide>}
      />
      {levels === null ? null : (
        <AddsUp
          kept={{ name: "Maturity", percent: value, fill: tone }}
          bracket={{ label: `Declared ${Math.round(levels)}%`, percent: levels }}
          parts={[
            { id: "outcomes-unmet", name: "Outcomes unmet", points: Math.max(levels - progress, 0), fill: hatchedUnmet(tone) },
            { id: "short-of-ga", name: "Short of GA", points: 100 - levels, fill: null },
          ]}
        />
      )}
      <MadeOf>
        <CapabilitiesRow levels={spread ?? readiness?.levels ?? []} />
        {readiness ? <UnmetRow unmet={readiness.unmet} /> : null}
      </MadeOf>
      {step && readiness ? (
        <>
          <LiftHead count={stepCount(readiness)} href={steps} />
          <StepLift step={step} figure={gain < 0.5 ? "+<1%" : `+${Math.round(gain)}%`} caption="maturity" opens={steps} />
        </>
      ) : null}
      <WorkingsLink concept="maturity" />
    </DetailsCard>
  );
}

/* What a maturity is of, for a screen reader, with how many capabilities it's across: "Maturity of Scheduling, across 4 capabilities". */
export const maturityLabel = (of: FigureOf, count?: number) =>
  `Maturity of ${of.name}${count === undefined ? "" : `, across ${plural(count, "capability", "capabilities")}`}`;
