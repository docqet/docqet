import Box from "@mui/material/Box";
import { KindIcon } from "../indexParts";
import type { CapabilityLevel } from "../../state";
import { DetailsCard, DetailsEyebrow, DetailsHead, DetailsWorkings } from "./DetailsPopover";
import { MATURITY_BANDS, MATURITY_LEVELS, clampMaturity, maturityBand } from "../maturity/maturity";
import { RingGlyph } from "../maturity/RingGlyph";
import { STABILITY, STABILITY_LEVEL_IDS, levelColor, type StabilityLevelId } from "../stability/stability";
import { LevelSpread } from "../stability/StabilitySpread";

/*
 * Every maturity comes from capabilities, never from its parts' figures: a
 * feature's from its own, an area's from those in its features, and a
 * project's from every started one it shows. A persona's is of what they
 * use, from the capabilities that say so, a problem's of what solves it, a
 * constraint's of what keeps to it, and an initiative's of what lists it.
 */
export type MaturitySubject = "feature" | "area" | "project" | "persona" | "problem" | "constraint" | "initiative";

export const SUBJECT_NAMES: Record<MaturitySubject, string> = {
  feature: "Feature",
  area: "Area",
  project: "Project",
  persona: "Persona",
  problem: "Problem",
  constraint: "Constraint",
  initiative: "Initiative",
};

/* What the work is on, in a sentence: "this feature", or "what they use". */
export const subjectPhrase = (subject: MaturitySubject) =>
  subject === "persona" ? "what they use" : subject === "problem" ? "what solves it" : subject === "constraint" ? "what keeps to it" : `this ${subject}`;

/* Which capabilities it's worked out from, in a phrase: "its capabilities", "the capabilities in its features". */
const COUNTS: Record<MaturitySubject, string> = {
  feature: "its capabilities",
  area: "the capabilities in its features",
  project: "every started capability it shows",
  persona: "the capabilities they use",
  problem: "the capabilities that solve it",
  constraint: "the capabilities that keep to it",
  initiative: "the capabilities that list it",
};

export type MaturityDetailsProps = {
  /** What it earns, 0 to 100; anything outside is clamped, and fractions rounded. */
  progress: number;
  /** What its levels alone would give, with every outcome they expect met, where it's known. */
  declared?: number | null;
  /** What it's the maturity of: a Feature, an area, a project, or what a persona uses, and so on. */
  subject: MaturitySubject;
  /** How many started Capabilities it's worked out from. */
  count?: number;
  /** What it's worked out from, for its spread: each Capability's level, null for a draft. */
  spread?: CapabilityLevel[];
  /** Draw the popover's card. `card={false}` leaves it out, for a card of your own. */
  card?: boolean;
};

/*
 * What each band tells whoever is looking, client or engineer: how far along
 * it is as a whole, and what to expect from it. True whatever the mix, since
 * a few established parts can carry a band, so it never claims what every
 * part is; the closing line sends them to each part's stability for that.
 */
const BAND_SUMMARIES: Record<StabilityLevelId, string> = {
  prototype: "Early days. Much of it is still being explored, and could change completely or be dropped.",
  alpha: "Taking shape. Some of it works, but much is still changing often, so expect bugs and breaking changes.",
  beta: "Firming up. Enough of it is settled or stable for real use, while other parts are still changing.",
  ga: "Well established. Most of it is stable and supported, while any newer parts settle in.",
};

function basis(subject: MaturitySubject, count: number) {
  return `Based on ${subject === "persona" || subject === "problem" || subject === "constraint" ? "the" : "its"} ${count} ${count === 1 ? "capability" : "capabilities"}`;
}

/*
 * How mature a Feature or a project is, for the client looking at it, laid
 * out as readiness's popover is: its ring and band, what it earns of what
 * its levels declare, what that band means, how its capabilities spread
 * across the levels, which are declared, and what maturity is. The ring
 * shows what it earns: the plain average of what each capability earns, its
 * level's score less each unmet outcome's share of what's left. It's the
 * content of MaturityRing's popover. Maturity is always drawn as the ring,
 * here too, never as a bar.
 */
export function MaturityDetails({ progress, declared, subject, count, spread, card = true }: MaturityDetailsProps) {
  const value = clampMaturity(progress);
  const levels = declared == null ? null : clampMaturity(declared);
  const band = maturityBand(value);
  return (
    <DetailsCard card={card} width={320}>
      <DetailsEyebrow>
        {subject === "persona"
          ? "Maturity of what they use"
          : subject === "problem"
            ? "Maturity of what solves it"
            : subject === "constraint"
              ? "Maturity of what keeps to it"
              : `${SUBJECT_NAMES[subject]} maturity`}
      </DetailsEyebrow>
      <Box sx={{ mt: 1.25, display: "flex", alignItems: "center", gap: 1.5 }}>
        <RingGlyph progress={value} size={56} />
        <Box sx={{ minWidth: 0 }}>
          <Box sx={[{ fontSize: "1.12em", fontWeight: 700 }, levelColor(band)]}>{MATURITY_BANDS[band]}</Box>
          {count === undefined ? null : <Box sx={{ color: "text.secondary" }}>{basis(subject, count)}</Box>}
          {levels === null ? null : (
            <Box sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
              {value}% earned of {levels}% declared
            </Box>
          )}
        </Box>
      </Box>
      <Box sx={{ mt: 1.25 }}>{BAND_SUMMARIES[band]}</Box>
      {spread?.length ? (
        <>
          <DetailsHead icon={<KindIcon kind="capability" size={13} />}>
            {spread.length} {spread.length === 1 ? "capability" : "capabilities"} by level
          </DetailsHead>
          <LevelSpread levels={spread} />
        </>
      ) : null}
      <Box sx={{ mt: 1.25, color: "text.secondary", fontSize: "0.92em" }}>
        Maturity is how far along the work on {subjectPhrase(subject)} is: what its capabilities earn of their stability, taken together. Whether to rely on it
        is its readiness.
      </Box>
      <DetailsWorkings>
        <div>
          Each capability&rsquo;s level declares its score: {STABILITY_LEVEL_IDS.map((id) => `${STABILITY[id].name} ${MATURITY_LEVELS[id].score}`).join(", ")}.
        </div>
        <div>
          It earns that less each unmet outcome&rsquo;s share of what&rsquo;s left: an outcome is unmet while a gap or open decision affects it, rated or not,
          and its share is its level&rsquo;s rise split across the outcomes first expected there. A tradeoff doesn&rsquo;t cost it: someone chose it.
        </div>
        <div>What {COUNTS[subject]} earn is averaged, each counted once, so dependable work counts for more by its score alone. Drafts don&rsquo;t count.</div>
        <div>Each quarter is a band: experimental, emerging, promising and established.</div>
      </DetailsWorkings>
    </DetailsCard>
  );
}
