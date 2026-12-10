import type { Theme } from "@mui/material/styles";
import { DetailsCard } from "./DetailsPopover";
import {
  AddsUp,
  FigureHero,
  FigureMeaning,
  FigureTop,
  LiftHead,
  MadeOf,
  WorkingsLink,
  hatchedAtStake,
  hatchedUnmet,
  stepsHrefOf,
  type FigureOf,
} from "./FigureParts";
import { CapabilitiesRow, DecisionsRow, GapsRow, UnmetRow } from "./MadeOfRows";
import { maturityBand } from "../maturity/maturity";
import { verdictTone } from "../risk/RiskScore";
import { Pie } from "../ring/Pie";
import { StepLift, bestStep, gainText, stepCount } from "../steps/Steps";
import { readinessBand, startedOf, type Readiness } from "../../state";
import { readinessColor } from "../Readiness";
import { plural } from "../names";
import { FromGuide, GuideSummary } from "../guide/FromGuide";
import { defines } from "../../guide";

/* Which capabilities a figure counts, under it: "From its 2 started capabilities", or, with `from`, "From the 14 started capabilities Theo uses". */
export const fromNote = (n: number, from?: string) =>
  from ? `From the ${plural(n, "started capability", "started capabilities")} ${from}` : `From its ${plural(n, "started capability", "started capabilities")}`;

/*
 * Readiness for its popover, laid out as maturity's and exposure's are:
 * what it's of, as a tag; its pie, percentage and band, and which
 * capabilities it counts; what the band means and what readiness is; how
 * it adds up from 100%, as a bar under maturity's bracket and a key of its
 * three parts, short of GA, at stake and outcomes unmet, each as the
 * percentage it takes off; what it's made of, its capabilities by level,
 * the outcomes left unmet, its gaps and its open decisions; the step that
 * would lift it most, linking to where they're all listed; and where how
 * it's worked out is explained.
 * `from` says which capabilities it counts, by how they relate to what it's
 * of: "Theo uses", "that solve it, whoever uses them". A persona's and a
 * problem's count different capabilities, so theirs always say.
 */
export function ReadinessDetails({ readiness, of, from }: { readiness: Readiness; of: FigureOf; from?: string }) {
  const percent = readiness.percent!;
  const color = readinessColor(percent);
  const maturity = readiness.maturity ?? 0;
  const maturityTone = (t: Theme) => t.vars.palette.stability[maturityBand(Math.round(maturity))];
  const stakeTone = verdictTone(readiness.exposure.band?.id ?? "acceptable");
  const step = bestStep(readiness);
  const steps = stepsHrefOf(of);
  return (
    <DetailsCard card width={300}>
      <FigureTop concept="Readiness" of={of} />
      <FigureHero
        glyph={<Pie percent={percent} size={44} sx={{ color }} />}
        figure={`${percent}%`}
        band={readinessBand(readiness)!.name}
        tone={color}
        note={fromNote(startedOf(readiness), from)}
      />
      {/* What the band recommends, and what readiness is, both from the guide. */}
      <FigureMeaning
        says={<GuideSummary of={`readiness-band/${readinessBand(readiness)!.name.toLowerCase()}`} />}
        means={<FromGuide of="readiness">{(w) => defines("Readiness", w.summary)}</FromGuide>}
      />
      <AddsUp
        kept={{ name: "Readiness", percent, fill: color }}
        bracket={{ label: `Maturity ${Math.round(maturity)}%`, percent: maturity }}
        parts={[
          { id: "at-stake", name: "At stake", points: readiness.atStake ?? 0, fill: hatchedAtStake(stakeTone) },
          { id: "outcomes-unmet", name: "Outcomes unmet", points: readiness.outcomesUnmet ?? 0, fill: hatchedUnmet(maturityTone) },
          { id: "short-of-ga", name: "Short of GA", points: readiness.levelsToGo ?? 0, fill: null },
        ]}
      />
      <MadeOf>
        <CapabilitiesRow levels={readiness.levels} />
        <UnmetRow unmet={readiness.unmet} />
        <GapsRow gaps={readiness.gaps} />
        <DecisionsRow decisions={readiness.decisions} />
      </MadeOf>
      {step ? (
        <>
          <LiftHead count={stepCount(readiness)} href={steps} />
          <StepLift step={step} figure={gainText(step.gain)} opens={steps} />
        </>
      ) : null}
      <WorkingsLink concept="readiness" />
    </DetailsCard>
  );
}
