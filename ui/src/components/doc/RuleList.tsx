import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import { Excerpt, InlineMarkdown } from "../markdown/Markdown";
import { StandingMark } from "../standing/StandingMark";
import { ConstraintIcon, RULE_STANDING_LABELS, plural } from "../names";
import { tagSx } from "../Fields";
import { Listing, type ListItem } from "../list/Listing";
import { find, type Capability, type Constraint, type DocqetState, type Rule, type RuleStanding } from "../../state";
import { docHref } from "../../routes";

/*
 * Rules, and the constraints followed beside them, as a list, the same on
 * the Rules page and on every doc page that lists them, since each is read
 * for what it promises: its standing at the left, its name, a Constraint
 * tag where it's one, a rule that comes from outside, why it exists, where
 * its evidence is, and, in words at the right, how those that follow it
 * stand on it. On one capability's page, its own standing on
 * each leads, and says itself in words at the right.
 */

/* A rule, or a constraint followed as one. */
export type Followed = { kind: "rule"; doc: Rule } | { kind: "constraint"; doc: Constraint };

/* How a rule stands for a capability, in a few words. */
export const STANDING_SHORT = { gap: "Not held yet", evidence: "Held, with evidence", trust: "Held, on trust" } as const;

/* How many places are a rule's or constraint's evidence. */
export const placesOf = (r: Rule | Constraint) => r.evidence.verifies.length + r.evidence.implements.length;

/* How many capabilities showing that follow it hold to it with evidence, on trust, and not yet. */
export type StandingCounts = Record<RuleStanding, number>;

export function standingCounts(state: DocqetState, f: Followed): StandingCounts {
  const counts: StandingCounts = { evidence: 0, trust: 0, gap: 0 };
  const followers = f.kind === "rule" ? f.doc.capabilities : f.doc.followers;
  for (const id of followers) {
    const standing = f.doc.standings[id];
    if (standing && find(state.capabilities, id)) counts[standing]++;
  }
  return counts;
}

/* How many follow it: the sum of its standings. */
export const followersOf = (counts: StandingCounts) => counts.evidence + counts.trust + counts.gap;

/* Its worst standing among those that follow it: not held, then on trust, then with evidence; null with none following it. */
export function worstStanding(counts: StandingCounts): RuleStanding | null {
  if (counts.gap) return "gap";
  if (counts.trust) return "trust";
  if (counts.evidence) return "evidence";
  return null;
}

/*
 * How those that follow it stand on it, in words, beside the mark that
 * leads its row: not held by how many first, since that's what needs
 * looking at; otherwise held by all of them, and how. Words, not marks, so
 * it doesn't read as a second standing.
 */
export function StandingWords({ counts }: { counts: StandingCounts }) {
  const n = followersOf(counts);
  if (!n)
    return (
      <Box component="span" sx={{ color: "text.disabled" }}>
        Nothing follows it
      </Box>
    );
  if (counts.gap)
    return (
      <Box component="span" sx={{ color: "warning.main", fontWeight: 600 }}>
        Not held by {counts.gap} of {n}
      </Box>
    );
  const all = n === 1 ? "Held" : `Held by all ${n}`;
  const how = !counts.trust ? "with evidence" : !counts.evidence ? "on trust" : `${counts.trust} on trust`;
  return (
    <Box component="span" sx={{ color: "text.secondary" }}>
      {all}, {how}
    </Box>
  );
}

/* The lead and figure columns' widths, the same on every list of rules. */
export const RULE_LEAD = 28;
export const RULE_FIGURE = 180;

/* A rule's or constraint's item in a list, as every list of them shows it; with `capability`, as it stands for that one. */
export function ruleItem(state: DocqetState, f: Followed, capability?: Capability): ListItem {
  const counts = standingCounts(state, f);
  const own = capability ? (f.kind === "rule" ? capability.ruleStandings[f.doc.id] : capability.constraintStandings[f.doc.id]) : undefined;
  const lead = own ?? worstStanding(counts);
  const places = placesOf(f.doc);
  return {
    lead: lead ? (
      <StandingMark standing={lead} label={own ? RULE_STANDING_LABELS[own] : `At worst: ${RULE_STANDING_LABELS[lead]}`} />
    ) : f.kind === "constraint" ? (
      <ConstraintIcon size={15} />
    ) : (
      <RuleRoundedIcon sx={{ fontSize: 15, color: "text.disabled" }} />
    ),
    title: f.doc.name,
    tags: f.kind === "constraint" ? <ConstraintTag source={f.doc.source} /> : undefined,
    body: f.doc.why ? <Excerpt text={f.doc.why} lines={2} /> : undefined,
    /* How many follow it is the figure's, so this says only where its evidence is. */
    meta: places ? `Evidence in ${plural(places, "place", "places")}` : "No evidence",
    figure: own ? (
      <Box component="span" sx={own === "gap" ? { color: "warning.main", fontWeight: 600 } : { color: "text.secondary" }}>
        {STANDING_SHORT[own]}
      </Box>
    ) : (
      <StandingWords counts={counts} />
    ),
  };
}

/* Those a capability doesn't hold first; otherwise those some follower doesn't hold first; then by name. */
function byStanding(state: DocqetState, capability?: Capability) {
  const notHeld = (f: Followed) =>
    capability
      ? Number((f.kind === "rule" ? capability.ruleStandings[f.doc.id] : capability.constraintStandings[f.doc.id]) === "gap")
      : Number(standingCounts(state, f).gap > 0);
  return (a: Followed, b: Followed) => notHeld(b) - notHeld(a) || a.doc.name.localeCompare(b.doc.name);
}

/*
 * Rules, and any constraints followed beside them, on a doc page's tab, as
 * on the Rules page: those not held first. The tab's section says what
 * they are, so the list has no title of its own.
 */
export function RuleList({
  state,
  rules,
  constraints = [],
  capability,
}: {
  state: DocqetState;
  rules: Rule[];
  constraints?: Constraint[];
  capability?: Capability;
}) {
  const rows: Followed[] = [...rules.map((doc): Followed => ({ kind: "rule", doc })), ...constraints.map((doc): Followed => ({ kind: "constraint", doc }))];
  return (
    <Listing
      rows={rows}
      rowKey={(f) => `${f.kind}:${f.doc.id}`}
      href={(f) => docHref(f.kind, f.doc.id)}
      of={{ one: "rule", many: "rules" }}
      title={null}
      orders={[{ id: "standing", name: "Not held first", sort: byStanding(state, capability) }]}
      item={(f) => ruleItem(state, f, capability)}
      leadWidth={RULE_LEAD}
      figureWidth={RULE_FIGURE}
      empty="None written down yet."
    />
  );
}

/* The Rules page's order: those some capability doesn't hold first, then by name. */
export const rulesNotHeldFirst = (state: DocqetState) => byStanding(state);

/*
 * A small tag after a constraint's name, among rules, saying it's a
 * constraint, a rule that comes from outside, with where it comes from on
 * hover.
 */
function ConstraintTag({ source }: { source: string | null }) {
  return (
    <Tooltip title={source ? <InlineMarkdown text={`Where it comes from: ${source}`} /> : "A rule that comes from outside"}>
      <Box component="span" tabIndex={0} sx={[tagSx, { display: "inline-block", color: "constraint.main", borderColor: "currentColor" }]}>
        Constraint
      </Box>
    </Tooltip>
  );
}
