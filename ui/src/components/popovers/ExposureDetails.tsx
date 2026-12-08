import Box from "@mui/material/Box";
import { KindIcon } from "../indexParts";
import { VERDICTS, exposureScore, verdictOf, type DecisionSpread, type Gap, type RiskAcross, type Exposure, type Verdict } from "../../state";
import { LeftMark } from "../left/LeftMark";
import { DetailsCard, DetailsEyebrow, DetailsHead, DetailsWorkings } from "./DetailsPopover";
import { RiskBars, VERDICT_COLORS, VerdictSpread } from "../risk/RiskScore";
import { plural } from "../names";

/*
 * The exposure of some capabilities, for its popover: its band and what that
 * puts at stake, the share, how the gaps, open decisions and unstable
 * dependencies on them spread across the verdicts, how it's worked out, and that it isn't their
 * stability. `of` names what it's of, as a phrase: "Scheduling", "what
 * serves Mira".
 */
export function ExposureDetails<T extends Gap>({
  risk,
  decisions,
  exposure,
  of,
}: {
  risk: RiskAcross<T>;
  decisions: DecisionSpread;
  exposure: Exposure;
  of: string;
}) {
  const band = exposure.band!;
  const n = exposure.capabilities;
  const open = VERDICTS.reduce((count, v) => count + decisions.counts[v], decisions.unrated);
  const dependencyScores = exposure.exposedTo.flatMap((x) => x.open.flatMap((o) => (o.dependency ? [o.score] : [])));
  const dependencies = {
    counts: Object.fromEntries(VERDICTS.map((v) => [v, dependencyScores.filter((s) => verdictOf(s) === v).length])) as Record<Verdict, number>,
  };
  return (
    <DetailsCard card width={320}>
      <DetailsEyebrow>Exposure of {of}</DetailsEyebrow>
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1, mt: 1, mb: 1, fontSize: "1.05em", fontWeight: 700 }}>
        <Box component="span" sx={{ color: VERDICT_COLORS[band.id] }}>
          {band.name}
        </Box>
        <Box component="span" sx={{ fontWeight: 500, color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
          {exposureScore(exposure.score!)} of 100
        </Box>
      </Box>
      <RiskBars verdict={band.id} size="wide" />
      <Box sx={{ mt: 1.25 }}>{band.says}</Box>
      {exposure.unacceptable ? (
        <Box sx={{ mt: 1 }}>
          {risk.counts.unacceptable + decisions.counts.unacceptable === 1 ? "One gap or decision here is" : "Some gaps or decisions here are"} unacceptable on
          their own, though averaged across its capabilities they&rsquo;re a smaller share.
        </Box>
      ) : null}
      {risk.items.length ? (
        <>
          <DetailsHead icon={<KindIcon kind="gap" size={13} />}>{plural(risk.items.length, "gap", "gaps")} by risk</DetailsHead>
          <VerdictSpread risk={risk} />
        </>
      ) : null}
      {open ? (
        <>
          <DetailsHead icon={<KindIcon kind="decision" size={13} />}>{plural(open, "open decision", "open decisions")} by risk</DetailsHead>
          <VerdictSpread risk={decisions} unrated={decisions.unrated} />
        </>
      ) : null}
      {dependencyScores.length ? (
        <>
          <DetailsHead icon={<LeftMark kind="dependency" size={13} />}>
            {plural(dependencyScores.length, "unstable dependency", "unstable dependencies")} by risk
          </DetailsHead>
          <VerdictSpread risk={dependencies} />
        </>
      ) : null}
      <Box sx={{ mt: 1.25, display: "grid", gap: 0.75, color: "text.secondary", fontSize: "0.92em" }}>
        <div>
          Exposure is how much the known problems here could cost the people relying on it. It&rsquo;s risk for the whole thing, with the same 0&ndash;100 score
          and the same verdicts as a gap&rsquo;s risk.
        </div>
        <div>
          It isn&rsquo;t stability. Stability says how much people can depend on each capability, as its team declares it. Exposure says what the gaps and open
          questions could cost them.
        </div>
      </Box>
      <DetailsWorkings>
        <div>
          Each capability starts from its worst gap, rated decision or unstable dependency: a capability it depends on that&rsquo;s less stable than it. The
          others can raise the score but never push it into a worse verdict, so a capability whose gaps are all acceptable stays acceptable. Decisions that
          aren&rsquo;t rated don&rsquo;t count.
        </div>
        <div>
          {n === 1 ? "With one capability, that's its exposure." : `Its ${n} capabilities are then averaged, with GA counting most and drafts not at all.`}
        </div>
      </DetailsWorkings>
    </DetailsCard>
  );
}
