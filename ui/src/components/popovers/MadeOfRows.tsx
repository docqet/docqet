import { KindIcon } from "../indexParts";
import { VERDICTS, type CapabilityLevel, type DecisionSpread, type Level, type RiskAcross } from "../../state";
import { STABILITY_LEVEL_IDS } from "../stability/stability";
import { LevelSpread } from "../stability/StabilitySpread";
import { VerdictSpread } from "../risk/RiskScore";
import { MadeOfRow } from "./FigureParts";

/*
 * The rows of a figure's "What it's made of" panel, each the same wherever
 * it shows: its capabilities by level, the outcomes left unmet by the level
 * that first expects them, its gaps and its open decisions by verdict. Each
 * shows only when there's something to count.
 */

export function CapabilitiesRow({ levels }: { levels: CapabilityLevel[] }) {
  if (!levels.length) return null;
  return (
    <MadeOfRow icon={<KindIcon kind="capability" size={14} />} name="Capabilities" count={levels.length}>
      <LevelSpread levels={levels} />
    </MadeOfRow>
  );
}

/* The outcomes left unmet, by the level that first expects each, as a spread in the levels' colors. */
export function UnmetRow({ unmet }: { unmet: Record<Level, number> }) {
  const levels = STABILITY_LEVEL_IDS.flatMap((l) => Array<CapabilityLevel>(unmet[l]).fill(l));
  if (!levels.length) return null;
  return (
    <MadeOfRow icon={<KindIcon kind="outcome" size={14} />} name="Outcomes unmet" count={levels.length}>
      <LevelSpread levels={levels} />
    </MadeOfRow>
  );
}

export function GapsRow({ gaps }: { gaps: RiskAcross<unknown> }) {
  if (!gaps.items.length) return null;
  return (
    <MadeOfRow icon={<KindIcon kind="gap" size={14} />} name="Gaps" count={gaps.items.length}>
      <VerdictSpread risk={gaps} />
    </MadeOfRow>
  );
}

export function DecisionsRow({ decisions }: { decisions: DecisionSpread }) {
  const open = VERDICTS.reduce((n, v) => n + decisions.counts[v], decisions.unrated);
  if (!open) return null;
  return (
    <MadeOfRow icon={<KindIcon kind="decision" size={14} />} name="Open decisions" count={open}>
      <VerdictSpread risk={decisions} unrated={decisions.unrated} />
    </MadeOfRow>
  );
}
