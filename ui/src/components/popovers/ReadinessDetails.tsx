import Box from "@mui/material/Box";
import { KindIcon } from "../indexParts";
import type { ReactNode } from "react";
import { DetailsCard, DetailsEyebrow, DetailsHead, DetailsWorkings } from "./DetailsPopover";
import { STABILITY, STABILITY_LEVEL_IDS, levelColor } from "../stability/stability";
import { LevelSpread } from "../stability/StabilitySpread";
import { RingGlyph } from "../maturity/RingGlyph";
import { MATURITY_BANDS, MATURITY_LEVELS, maturityBand } from "../maturity/maturity";
import { RiskBars, VERDICT_COLORS, VerdictSpread } from "../risk/RiskScore";
import { Pie } from "../ring/Pie";
import { VERDICTS, exposureScore, readinessBand, startedOf, type Drag, type DragPart, type Readiness } from "../../state";
import { readinessColor } from "../Readiness";
import { InlineMarkdown } from "../markdown/Markdown";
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

/* The three parts of what's missing from 100%, in order, each named on its own and as it reads in a sentence. */
const PARTS: { id: DragPart; title: string; name: string }[] = [
  { id: "levels-to-go", title: "Levels to go", name: "levels to go" },
  { id: "outcomes-unmet", title: "Outcomes unmet", name: "outcomes unmet" },
  { id: "at-stake", title: "At stake", name: "at stake" },
];

/* Points of readiness, to one place. */
const points = (n: number) => n.toFixed(1);

/* Readiness given back, as a step's gain reads: under 1% but above none reads <1%. */
const givesBackText = (n: number) => (n < 0.5 ? "<1%" : `${Math.round(n)}%`);

/* What would give back most within the part that drags readiness most, in a sentence, or null when nothing in it would. */
function GivesBack({ drag }: { drag: Drag }) {
  const by = ` would give back ${givesBackText(drag.givesBack)}.`;
  if (drag.capability)
    return (
      <>
        <strong>{drag.capability.name}</strong> reaching GA{by}
      </>
    );
  if (drag.gap)
    return (
      <>
        Closing{" "}
        <strong>
          <InlineMarkdown text={drag.gap.name} />
        </strong>
        {by}
      </>
    );
  if (drag.decision)
    return (
      <>
        Answering{" "}
        <strong>
          <InlineMarkdown text={drag.decision.name} />
        </strong>
        {by}
      </>
    );
  return null;
}

/*
 * Readiness for its popover, laid out as maturity's and exposure's are:
 * its quarter, percentage and bar, what that recommends, then why it's
 * there: the maturity they earn, as its ring, and the exposure, as risk's
 * bars and score; what's missing from 100%, in its three parts, levels to
 * go, outcomes unmet and what's at stake, each in points; what drags it
 * most, the largest part and what within it would give back most; how its
 * capabilities spread across the levels, and its gaps and open decisions
 * across the verdicts. Then what readiness is, and how it's worked out:
 * 100% less the three parts.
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
  const missing: Record<DragPart, number> = {
    "levels-to-go": readiness.levelsToGo ?? 0,
    "outcomes-unmet": readiness.outcomesUnmet ?? 0,
    "at-stake": readiness.atStake ?? 0,
  };
  const { drag } = readiness;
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
      <DetailsHead>What&rsquo;s missing from 100%</DetailsHead>
      <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "1fr auto", columnGap: 2, rowGap: 0.25, fontVariantNumeric: "tabular-nums" }}>
        {PARTS.map(({ id, title }) => (
          <Box key={id} sx={{ display: "contents", fontWeight: drag?.part === id ? 700 : 400, "& dd": { m: 0, textAlign: "right" } }}>
            <dt>{title}</dt>
            <dd>{points(missing[id])} points</dd>
          </Box>
        ))}
      </Box>
      {drag ? (
        <Box sx={{ mt: 1 }}>
          {PARTS.find((p) => p.id === drag.part)!.title} drags it most, at {points(drag.points)} points. <GivesBack drag={drag} />
        </Box>
      ) : null}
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
          100% − {PARTS.map(({ id, name }) => `${points(missing[id])} ${name}`).join(" − ")} ≈ {readiness.percent}%
        </Box>
        <div>
          Levels to go is 100 less what each capability&rsquo;s level declares:{" "}
          {STABILITY_LEVEL_IDS.map((id) => `${STABILITY[id].name} ${100 - MATURITY_LEVELS[id].score}`).join(", ")}. Promoting gives it back.
        </div>
        <div>
          Outcomes unmet is what each level declares less what the capability earns, {maturity}% of {declared}% here: each expected outcome a gap or decision
          leaves unmet, rated or not. Closing gaps and answering decisions give it back.
        </div>
        <div>
          At stake is what each capability earns × its share at stake, led by its riskiest gap or rated decision, the risk squared. Acceptable takes up to about
          11%, tolerable up to about 44%. Closing, answering or rating lower gives it back.
        </div>
        <div>
          Each is averaged across the {plural(started, "started capability", "started capabilities")} {from ?? "it counts"}. Drafts don&rsquo;t count.
        </div>
        <div>Each quarter is a band: unready, partial, viable and ready.</div>
      </DetailsWorkings>
    </DetailsCard>
  );
}
