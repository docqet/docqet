import Box from "@mui/material/Box";
import { KindIcon } from "../indexParts";
import type { ReactNode } from "react";
import { DetailsCard, DetailsEyebrow, DetailsHead, DetailsWorkings } from "./DetailsPopover";
import { levelColor } from "../stability/stability";
import { LevelSpread } from "../stability/StabilitySpread";
import { RingGlyph } from "../maturity/RingGlyph";
import { MATURITY_BANDS, maturityBand } from "../maturity/maturity";
import { RiskBars, VERDICT_COLORS, VerdictSpread } from "../risk/RiskScore";
import { Pie } from "../ring/Pie";
import { VERDICTS, atStakePercent, exposureScore, readinessBand, startedOf, type Readiness } from "../../state";
import { readinessColor } from "../Readiness";
import { plural } from "../names";

/* One of the two figures readiness is worked out from: its ring, then its name over its band. */
function Factor({ ring, name, children }: { ring: ReactNode; name: string; children: ReactNode }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0, lineHeight: 1.3 }}>
      {ring}
      <div>
        <Box sx={{ fontSize: "0.92em", color: "text.secondary" }}>{name}</Box>
        {children}
      </div>
    </Box>
  );
}

/*
 * Readiness for its popover, laid out as maturity's and exposure's are:
 * its quarter, percentage and bar, what that recommends, then why it's
 * there: the maturity they earn, as its ring, and the exposure,
 * as risk's bars and score, and how its capabilities spread across the levels, and its gaps
 * and open decisions across the verdicts. Then what readiness is, and how it's worked out:
 * the maturity they earn, of what their levels alone would give, less what
 * the exposure puts at stake, its score squared.
 * What each capability still needs is on the page, not here. `from` says
 * which capabilities it counts, by how they relate to what it's of, after
 * how many there are: "Theo uses", "that solve it, whoever uses them". A
 * persona's and a problem's count different capabilities, so theirs always
 * say.
 */
export function ReadinessDetails({ readiness, of, from }: { readiness: Readiness; of: string; from?: string }) {
  const started = startedOf(readiness);
  const { exposure, levels, gaps, decisions } = readiness;
  const open = VERDICTS.reduce((n, v) => n + decisions.counts[v], decisions.unrated);
  const maturity = Math.round(readiness.maturity!);
  const declared = Math.round(readiness.declared ?? readiness.maturity!);
  const atStake = atStakePercent(readiness.atStake ?? 0);
  const band = maturityBand(maturity);
  const color = readinessColor(readiness.percent!);
  return (
    <DetailsCard card width={320}>
      <DetailsEyebrow>{of}</DetailsEyebrow>
      {from ? (
        <Box sx={{ mt: 0.5, color: "text.secondary", fontSize: "0.92em" }}>
          Counts the {plural(started, "started capability", "started capabilities")} {from}.
        </Box>
      ) : null}
      <Box sx={{ mt: 1.25, display: "flex", alignItems: "center", gap: 1.5 }}>
        <Pie percent={readiness.percent!} size={56} sx={{ color }} />
        <div>
          <Box sx={{ fontSize: "1.12em", fontWeight: 700, color }}>{readinessBand(readiness)!.name}</Box>
          <Box sx={{ color, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{readiness.percent}%</Box>
        </div>
      </Box>
      <Box sx={{ mt: 1.25 }}>{readinessBand(readiness)!.says}</Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5, mt: 1.5 }}>
        <Factor ring={<RingGlyph progress={maturity} size={40} />} name="Maturity">
          <Box component="strong" sx={levelColor(band)}>
            {MATURITY_BANDS[band]}
          </Box>
        </Factor>
        {exposure.score !== null && exposure.band ? (
          <Factor ring={<RiskBars verdict={exposure.band.id} size="small" />} name="Exposure">
            <Box component="strong" sx={{ color: VERDICT_COLORS[exposure.band.id], fontVariantNumeric: "tabular-nums" }}>
              {exposureScore(exposure.score)} {exposure.band.name}
            </Box>
          </Factor>
        ) : null}
      </Box>
      <DetailsHead icon={<KindIcon kind="capability" size={13} />}>{plural(levels.length, "capability", "capabilities")} by level</DetailsHead>
      <LevelSpread levels={levels} />
      {gaps.items.length ? (
        <>
          <DetailsHead icon={<KindIcon kind="gap" size={13} />}>{plural(gaps.items.length, "gap", "gaps")} by risk</DetailsHead>
          <VerdictSpread risk={gaps} />
        </>
      ) : null}
      {open ? (
        <>
          <DetailsHead icon={<KindIcon kind="decision" size={13} />}>{plural(open, "open decision", "open decisions")} by risk</DetailsHead>
          <VerdictSpread risk={decisions} unrated={decisions.unrated} />
        </>
      ) : null}
      <Box sx={{ mt: 1.25, color: "text.secondary", fontSize: "0.92em" }}>
        Whether people can rely on this today: how far along it is, less what the known problems could cost them. It&rsquo;s our recommendation, from
        what&rsquo;s written down, and you&rsquo;re the judge.
      </Box>
      <DetailsWorkings>
        <Box sx={{ color: "text.primary", fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
          {maturity}% mature × (1 − {atStake} at stake) = {readiness.percent}%
        </Box>
        <div>
          Its maturity is what its capabilities earn of their levels: {maturity}% of the {declared}% their levels would give, less each expected outcome a gap
          or decision leaves unmet. Exposure {exposureScore(exposure.score ?? 0)} puts {atStake} at stake, its score squared.
        </div>
        <div>
          Both are from the {plural(started, "started capability", "started capabilities")} {from ?? "it counts"}. Drafts don&rsquo;t count. Acceptable takes
          off up to about 11%, tolerable up to about 44%.
        </div>
        <div>Each quarter is a band: unready, partial, viable and ready.</div>
      </DetailsWorkings>
    </DetailsCard>
  );
}
