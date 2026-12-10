import Box from "@mui/material/Box";
import {
  RISK_BANDS,
  atStakeOf,
  atStakePercent,
  exposureScore,
  riskBandOf,
  type DecisionSpread,
  type Exposure,
  type Gap,
  type OpenOn,
  type Readiness,
  type RiskAcross,
} from "../../state";
import { DetailsCard, DetailsHead } from "./DetailsPopover";
import { FigureHero, FigureMeaning, FigureTop, LiftHead, MadeOf, WorkingsLink, stepsHrefOf, type FigureOf } from "./FigureParts";
import { RiskBars, VERDICT_COLORS, verdictTone } from "../risk/RiskScore";
import { DecisionsRow, GapsRow } from "./MadeOfRows";
import { InlineMarkdown } from "../markdown/Markdown";
import { KindTag, StepLift, bestStepBy, stepCount } from "../steps/Steps";
import { plural } from "../names";
import { FromGuide, GuideSummary } from "../guide/FromGuide";
import { defines } from "../../guide";

/*
 * Where the exposure falls on risk's scale: the three verdicts' bands, faint,
 * with a mark at the score, and their names under them.
 */
function ExposureScale({ score }: { score: number }) {
  const at = Math.min(Math.max(score, 0), 100);
  return (
    <Box sx={{ mt: 0.5 }}>
      <Box aria-hidden sx={{ position: "relative", display: "flex", gap: "2px", height: 10, borderRadius: "3px", overflow: "hidden" }}>
        {RISK_BANDS.map((b, i) => (
          <Box
            key={b.id}
            sx={{ background: (t) => `color-mix(in srgb, ${verdictTone(b.id)(t)} 45%, transparent)` }}
            style={{ flex: `${(RISK_BANDS[i + 1]?.from ?? 100) - b.from} 1 0` }}
          />
        ))}
        <Box
          sx={{ position: "absolute", top: 0, bottom: 0, width: 3, ml: "-1.5px", borderRadius: "1px", bgcolor: "text.primary" }}
          style={{ left: `${at}%` }}
        />
      </Box>
      <Box sx={{ mt: 0.25, display: "flex", fontSize: "0.84em", color: "text.disabled" }}>
        {RISK_BANDS.map((b, i) => (
          <Box
            key={b.id}
            component="span"
            sx={{ textAlign: i === RISK_BANDS.length - 1 ? "right" : "left", color: riskBandOf(score).id === b.id ? VERDICT_COLORS[b.id] : undefined }}
            style={{ flex: `${(RISK_BANDS[i + 1]?.from ?? 100) - b.from} 1 0` }}
          >
            {b.name}
          </Box>
        ))}
      </Box>
    </Box>
  );
}

/*
 * The riskiest gap or decision of all, closing how it adds up, since the
 * riskiest sets the band: its risk's bars where a row's icon goes, and its
 * score, in its verdict's color, where a count goes; then its kind's tag, as
 * a step's row has, and its name.
 */
function Riskiest({ open }: { open: OpenOn }) {
  const verdict = riskBandOf(open.score).id;
  return (
    <Box
      sx={{
        mt: 1,
        px: 1.25,
        py: 1,
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        borderRadius: "8px",
        border: 1,
        borderColor: "divider",
        bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 4%, transparent)`,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        <RiskBars verdict={verdict} size="small" />
        <span>Riskiest</span>
        <Box component="span" sx={{ ml: "auto", fontWeight: 650, fontVariantNumeric: "tabular-nums", color: VERDICT_COLORS[verdict] }}>
          {exposureScore(open.score)}
        </Box>
      </Box>
      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
        <KindTag group={open.gap ? "gap" : "decision"} count={1} />
        <Box sx={{ minWidth: 0, fontWeight: 600 }}>
          <InlineMarkdown text={open.gap ? open.gap.name : open.decision!.name} />
        </Box>
      </Box>
    </Box>
  );
}

/*
 * The exposure of some capabilities, for its popover, laid out as
 * readiness's and maturity's are: what it's of, as a tag; its bars, score
 * and band, and how much it puts at stake; what the band means and what
 * exposure is; how it adds up, as where it falls on risk's scale, how the
 * riskiest leads, and the riskiest of all; what it's made of, the gaps and
 * the open decisions by verdict; the step that would lower it most; and
 * where how it's worked out is explained.
 */
export function ExposureDetails<T extends Gap>({
  risk,
  decisions,
  exposure,
  of,
  readiness,
}: {
  risk: RiskAcross<T>;
  decisions: DecisionSpread;
  exposure: Exposure;
  of: FigureOf;
  /* Its readiness, where it's known, for the step that would lower exposure most. */
  readiness?: Readiness;
}) {
  const band = exposure.band!;
  const score = exposure.score!;
  const n = exposure.capabilities;
  /* The riskiest of all, not the first capability's: that one adds most, weighed by its level, but its riskiest may not be the highest score. */
  const riskiest = exposure.exposedTo.flatMap((e) => e.open).reduce<OpenOn | null>((top, o) => (!top || o.score > top.score ? o : top), null);
  const step = readiness ? bestStepBy(readiness, (s) => score - s.exposure) : null;
  const drop = step ? score - step.exposure : 0;
  const steps = stepsHrefOf(of);
  const stake = atStakePercent(atStakeOf(score) * 100);
  return (
    <DetailsCard card width={300}>
      <FigureTop concept="Exposure" of={of} />
      <FigureHero
        glyph={
          <Box sx={{ width: 44, display: "flex", justifyContent: "center" }}>
            <RiskBars verdict={band.id} size="wide" />
          </Box>
        }
        figure={String(exposureScore(score))}
        band={band.name}
        tone={VERDICT_COLORS[band.id]}
        note={of.kind === "capability" ? `${stake} at stake` : `${stake} at stake, across ${plural(n, "capability", "capabilities")}`}
      />
      {/* What the verdict says, and what exposure is, both from the guide. */}
      <FigureMeaning
        says={<GuideSummary of={`verdict/${band.id}`} />}
        means={
          <>
            <FromGuide of="exposure">{(w) => defines("Exposure", w.summary)}</FromGuide> It isn&rsquo;t stability.
          </>
        }
      />
      <DetailsHead>How it adds up</DetailsHead>
      <ExposureScale score={score} />
      <Box sx={{ mt: 1, color: "text.secondary" }}>
        {n === 1
          ? "Its riskiest gap or decision sets its band, and the rest add within it."
          : "Each capability's riskiest gap or decision sets its band, and the rest add within it. Then they're averaged, each weighed by its level."}
      </Box>
      {riskiest ? <Riskiest open={riskiest} /> : null}
      <MadeOf>
        <GapsRow gaps={risk} />
        <DecisionsRow decisions={decisions} />
      </MadeOf>
      {step && readiness ? (
        <>
          <LiftHead count={stepCount(readiness)} href={steps} />
          <StepLift step={step} figure={`−${Math.max(Math.round(drop), 1)}`} caption="exposure" opens={steps} />
        </>
      ) : null}
      <WorkingsLink concept="exposure" />
    </DetailsCard>
  );
}
