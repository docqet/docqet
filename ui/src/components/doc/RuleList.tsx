import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import { Excerpt, InlineMarkdown } from "../markdown/Markdown";
import { STANDING_COLORS, StandingMark } from "../standing/StandingMark";
import { ConstraintIcon, RULE_STANDING_LABELS, plural } from "../names";
import { tagSx } from "../Fields";
import { RuleKindChip } from "./RuleKindChip";
import { Listing, type ListFilter, type ListItem, type ListOrder } from "../list/Listing";
import { CountStat, FirstStat, SpreadStat } from "../list/ListPage";
import { listHref } from "../list/controls";
import { find, gapsById, type Capability, type Constraint, type DocqetState, type Reference, type Rule, type RuleStanding } from "../../state";
import { docHref } from "../../routes";

/*
 * Rules and constraints, the rules that come from outside, as a list, the
 * same on the Rules and Constraints pages and on every doc page that lists
 * them, since each is read for what it promises: its weakest standing at
 * the left, its name, its kind as a tag, or a Constraint tag where it's one
 * among rules, its description, where its evidence is, and, at the right, how many things keep
 * to it and how many known gaps say it isn't held yet. On one capability's
 * page, its own standing on each leads, and says itself in words at the
 * right.
 */

/* A rule, or a constraint followed as one. */
export type Followed = { kind: "rule"; doc: Rule } | { kind: "constraint"; doc: Constraint };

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

/* How many things keep to it: the capabilities showing that follow it, and, for a constraint, the rules, mechanisms and components that respect it. */
export const keptBy = (state: DocqetState, f: Followed) => followersOf(standingCounts(state, f)) + (f.kind === "constraint" ? f.doc.respectedBy.length : 0);

/* How many known gaps say a capability doesn't hold to it yet. */
export const knownGaps = (state: DocqetState, f: Followed) => gapsById(state, f.doc.gaps).length;

/* The Held filter's values: its weakest standing among what follows it. One nothing follows shows only with any. */
const HELD: Record<RuleStanding, { name: string; says: string }> = {
  gap: { name: "Not yet", says: "A gap says some capability that follows it doesn't hold to it yet." },
  trust: { name: "On trust", says: "Every capability that follows it holds to it, some with nothing pointing at it as evidence." },
  evidence: { name: "With evidence", says: "Every capability that follows it holds to it, and something in the repository points at it as evidence." },
};

/* A filter value's name, with what it means on hover. */
const said = (name: string, says: string) => (
  <Tooltip title={says} placement="right">
    <span>{name}</span>
  </Tooltip>
);

/* The two filters every list of rules or constraints has: how it's held, and whether anything keeps to it. */
export function followedFilters(state: DocqetState): ListFilter<Followed>[] {
  return [
    {
      id: "held",
      label: "Held",
      values: ["gap", "trust", "evidence"],
      name: (v) => said(HELD[v as RuleStanding].name, HELD[v as RuleStanding].says),
      of: (f) => worstStanding(standingCounts(state, f)) ?? "none",
    },
    {
      id: "kept",
      label: "Kept by",
      values: ["yes", "no"],
      name: (v) => (v === "yes" ? said("Something", "At least one thing keeps to it.") : said("Nothing", "Nothing keeps to it yet.")),
      of: (f) => (keptBy(state, f) ? "yes" : "no"),
    },
  ];
}

/* The orders every list of rules or constraints has: known gaps first, by name, and most kept first. */
export function followedOrders(state: DocqetState, many: string): ListOrder<Followed, never>[] {
  const byName = (a: Followed, b: Followed) => a.doc.name.localeCompare(b.doc.name);
  return [
    {
      id: "gaps",
      name: "Known gaps first",
      note: `Those with the most known gaps first, then by name.`,
      sort: (a, b) => knownGaps(state, b) - knownGaps(state, a) || byName(a, b),
    },
    { id: "name", name: "Name", note: "By name.", sort: byName },
    { id: "kept", name: "Most kept", note: `The ${many} the most things keep to first.`, sort: (a, b) => keptBy(state, b) - keptBy(state, a) || byName(a, b) },
  ];
}

/*
 * The three cards over a list of rules or constraints: how they're held,
 * each part opening its filter, with those nothing keeps to; the one with
 * the most known gaps; and how many nothing keeps to yet.
 */
export function followedCards(
  state: DocqetState,
  rows: Followed[],
  { label, term, one, nobody }: { label: string; term: "rule" | "constraint"; one: string; nobody: string },
): [ReactNode, ReactNode, ReactNode] {
  const worst = (f: Followed) => worstStanding(standingCounts(state, f)) ?? "none";
  const count = (v: string) => rows.filter((f) => worst(f) === v).length;
  const unkept = rows.filter((f) => !keptBy(state, f)).length;
  const most = [...rows].sort((a, b) => knownGaps(state, b) - knownGaps(state, a))[0];
  const gaps = most ? knownGaps(state, most) : 0;
  const counts = most ? standingCounts(state, most) : null;
  return [
    <SpreadStat
      key="spread"
      label={label}
      term={term}
      value={rows.length}
      parts={[
        { key: "gap", name: "not held yet", n: count("gap"), color: STANDING_COLORS.gap, href: listHref(undefined, { held: "gap" }) },
        { key: "trust", name: "held on trust", n: count("trust"), color: STANDING_COLORS.trust, href: listHref(undefined, { held: "trust" }) },
        { key: "evidence", name: "held with evidence", n: count("evidence"), color: STANDING_COLORS.evidence, href: listHref(undefined, { held: "evidence" }) },
        /* A constraint no capability follows, which a rule, mechanism or component respects, has no standing of its own. */
        { key: "respected", name: "only respected", n: count("none") - unkept, color: "text.secondary" },
        { key: "none", name: "kept by nothing", n: unkept, color: "text.disabled", href: listHref(undefined, { kept: "no" }) },
      ]}
      none={`No ${label.toLowerCase()} written down yet`}
    />,
    <FirstStat
      key="first"
      label="Most known gaps"
      term="gap"
      name={most && gaps ? most.doc.name : null}
      note={most && gaps && counts ? `${plural(gaps, "known gap", "known gaps")}: not held by ${counts.gap} of ${followersOf(counts)} following it` : undefined}
      href={most ? docHref(most.kind, most.doc.id) : undefined}
      none={{ value: "None", note: `No gap says a ${one} isn't held` }}
    />,
    <CountStat
      key="count"
      label="Kept by nothing"
      n={unkept}
      note={unkept === 1 ? `${capitalized(one)} ${nobody} yet` : `${capitalized(one)}s ${nobody} yet`}
      none={`Something keeps to every ${one}`}
      href={listHref(undefined, { kept: "no" })}
    />,
  ];
}

const capitalized = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* How many keep to it, and how many known gaps it has, at the right of its row; the gaps in a gap's amber. */
function KeptWords({ kept, gaps }: { kept: number; gaps: number }) {
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
      <Box component="span" sx={{ color: kept ? "text.secondary" : "text.disabled" }}>
        {kept ? `Kept by ${kept}` : "Kept by nothing"}
      </Box>
      <Box component="span" sx={gaps ? { color: "warning.main", fontWeight: 600 } : { color: "text.disabled" }}>
        {gaps ? plural(gaps, "known gap", "known gaps") : "No known gaps"}
      </Box>
    </Box>
  );
}

/* The lead and figure columns' widths, the same on every list of rules. */
export const RULE_LEAD = 28;
export const RULE_FIGURE = 180;

/*
 * A rule's or constraint's item in a list, as every list of them shows it;
 * with `capability`, as it stands for that one. `tag` says a constraint is
 * one, where it's among rules; on a list of constraints alone, where it
 * comes from takes the tag's place.
 */
export function ruleItem(state: DocqetState, f: Followed, { capability, tag = true }: { capability?: Capability; tag?: boolean } = {}): ListItem {
  const counts = standingCounts(state, f);
  const own = capability ? (f.kind === "rule" ? capability.ruleStandings[f.doc.id] : capability.constraintStandings[f.doc.id]) : undefined;
  const lead = own ?? worstStanding(counts);
  const places = placesOf(f.doc);
  const evidence = places ? `Evidence in ${plural(places, "place", "places")}` : "No evidence";
  const source = f.kind === "constraint" && !tag ? f.doc.source : null;
  return {
    lead: lead ? (
      <StandingMark standing={lead} label={own ? RULE_STANDING_LABELS[own] : `At worst: ${RULE_STANDING_LABELS[lead]}`} />
    ) : f.kind === "constraint" ? (
      <ConstraintIcon size={15} />
    ) : (
      <RuleRoundedIcon sx={{ fontSize: 15, color: "text.secondary" }} />
    ),
    title: f.doc.name,
    tags: f.kind === "rule" ? <RuleKindChip kind={f.doc.kind} /> : tag ? <ConstraintTag source={f.doc.source} references={f.doc.references} /> : undefined,
    body: f.doc.description?.trim() ? <Excerpt text={f.doc.description} lines={2} /> : undefined,
    /* How many keep to it is the figure's, so this says where it comes from, for a constraint alone, and where its evidence is. */
    meta: source ? (
      <>
        <InlineMarkdown text={source} /> · {evidence}
      </>
    ) : (
      evidence
    ),
    figure: own ? (
      <Box component="span" sx={own === "gap" ? { color: "warning.main", fontWeight: 600 } : { color: "text.secondary" }}>
        {RULE_STANDING_LABELS[own]}
      </Box>
    ) : (
      <KeptWords kept={keptBy(state, f)} gaps={knownGaps(state, f)} />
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
  /* Constraints alone say where they come from instead of a Constraint tag. */
  const among = rules.length > 0;
  return (
    <Listing
      rows={rows}
      rowKey={(f) => `${f.kind}:${f.doc.id}`}
      href={(f) => docHref(f.kind, f.doc.id)}
      of={among || !constraints.length ? { one: "rule", many: "rules" } : { one: "constraint", many: "constraints" }}
      title={null}
      orders={[{ id: "standing", name: "Not held first", sort: byStanding(state, capability) }]}
      item={(f) => ruleItem(state, f, { capability, tag: among })}
      leadWidth={RULE_LEAD}
      figureWidth={RULE_FIGURE}
      empty="None written down yet."
    />
  );
}

/*
 * A small tag after a constraint's name, among rules, saying it's a
 * constraint, a rule that comes from outside, with where it comes from,
 * and the documents it cites, on hover.
 */
function ConstraintTag({ source, references }: { source: string | null; references: Reference[] }) {
  const cited = references.map((r) => r.name).join("; ");
  const title = source ? `Where it comes from: ${source}${cited ? ` (${cited})` : ""}` : null;
  return (
    <Tooltip title={title ? <InlineMarkdown text={title} /> : "A rule that comes from outside"}>
      <Box component="span" tabIndex={0} sx={[tagSx, { display: "inline-block", color: "constraint.main", borderColor: "currentColor" }]}>
        Constraint
      </Box>
    </Tooltip>
  );
}
