import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import { Excerpt, InlineMarkdown } from "../markdown/Markdown";
import { STANDING_COLORS, StandingMark } from "../standing/StandingMark";
import { RULE_STANDING_LABELS, plural } from "../names";
import { tagSx } from "../Fields";
import { Listing, type ListFilter, type ListItem, type ListOrder } from "../list/Listing";
import { CountStat, FirstStat, SpreadStat } from "../list/ListPage";
import { listHref } from "../list/controls";
import { find, followersOfRule, gapsById, refParts, type Capability, type DocqetState, type Rule, type RuleStanding, type TechnicalDoc } from "../../state";
import { SIDE_NAMES, docHref } from "../../routes";

/*
 * Rules as a list, the same on both Rules pages, the product's and the
 * technical side's, and on every doc page that lists them, since each is
 * read for what must hold: its weakest standing at the left, its name, its
 * description, where it comes from and where its evidence is, and, at the
 * right, how many things keep to it and how many known gaps say it isn't
 * held yet. On the page of a capability, mechanism or component, its own
 * standing on each leads, and says itself in words at the right.
 */

/* How many places are a rule's evidence. */
export const placesOf = (r: Rule) => r.evidence.verifies.length + r.evidence.implements.length;

/* Something that follows rules: a capability, or a mechanism or component. */
type Follower = Capability | TechnicalDoc;

/* Whether a doc a rule names as following it is showing. */
function isShowing(state: DocqetState, ref: string): boolean {
  const { type, id } = refParts(ref);
  const docs: { id: string }[] =
    type === "feature" ? state.features : type === "capability" ? state.capabilities : type === "mechanism" ? state.mechanisms : state.components;
  return Boolean(find(docs, id));
}

/* How many of the docs showing that follow it hold to it with evidence, on trust, and not yet. */
export type StandingCounts = Record<RuleStanding, number>;

export function standingCounts(state: DocqetState, rule: Rule): StandingCounts {
  const counts: StandingCounts = { evidence: 0, trust: 0, gap: 0 };
  for (const ref of followersOfRule(rule)) {
    const standing = rule.standings[ref];
    if (standing && isShowing(state, ref)) counts[standing]++;
  }
  return counts;
}

/* How many things showing keep to it: the sum of its standings. */
const total = (counts: StandingCounts) => counts.evidence + counts.trust + counts.gap;
export const keptBy = (state: DocqetState, rule: Rule) => total(standingCounts(state, rule));

/* Its worst standing among those that follow it: not held, then on trust, then with evidence; null with none following it. */
export function worstStanding(counts: StandingCounts): RuleStanding | null {
  if (counts.gap) return "gap";
  if (counts.trust) return "trust";
  if (counts.evidence) return "evidence";
  return null;
}

/* How many known gaps say something doesn't hold to it yet. */
export const knownGaps = (state: DocqetState, rule: Rule) => gapsById(state, rule.gaps).length;

/* The Held filter's values: its weakest standing among what follows it. One nothing follows shows only with any. */
const HELD: Record<RuleStanding, { name: string; says: string }> = {
  gap: { name: "Not yet", says: "A gap says something that follows it doesn't hold to it yet." },
  trust: { name: "On trust", says: "Everything that follows it holds to it, some with nothing pointing at it as evidence." },
  evidence: { name: "With evidence", says: "Everything that follows it holds to it, and something in the repository points at it as evidence." },
};

/* A filter value's name, with what it means on hover. */
const said = (name: string, says: string) => (
  <Tooltip title={says} placement="right">
    <span>{name}</span>
  </Tooltip>
);

/* The two filters a list of rules has: how each is held, and whether anything keeps to it. */
export function ruleFilters(state: DocqetState): ListFilter<Rule>[] {
  return [
    {
      id: "held",
      label: "Held",
      values: ["gap", "trust", "evidence"],
      name: (v) => said(HELD[v as RuleStanding].name, HELD[v as RuleStanding].says),
      of: (r) => worstStanding(standingCounts(state, r)) ?? "none",
    },
    {
      id: "kept",
      label: "Kept by",
      values: ["yes", "no"],
      name: (v) => (v === "yes" ? said("Something", "At least one thing keeps to it.") : said("Nothing", "Nothing keeps to it yet.")),
      of: (r) => (keptBy(state, r) ? "yes" : "no"),
    },
  ];
}

/* The orders a list of rules has: known gaps first, by name, and most kept first. */
export function ruleOrders(state: DocqetState): ListOrder<Rule, never>[] {
  const byName = (a: Rule, b: Rule) => a.name.localeCompare(b.name);
  return [
    {
      id: "gaps",
      name: "Known gaps first",
      note: "Those with the most known gaps first, then by name.",
      sort: (a, b) => knownGaps(state, b) - knownGaps(state, a) || byName(a, b),
    },
    { id: "name", name: "Name", note: "By name.", sort: byName },
    { id: "kept", name: "Most kept", note: "The rules the most things keep to first.", sort: (a, b) => keptBy(state, b) - keptBy(state, a) || byName(a, b) },
  ];
}

/*
 * The three cards over a list of rules: how they're held, each part opening
 * its filter, with those nothing keeps to; the one with the most known
 * gaps; and how many nothing keeps to yet, which `nobody` says in words.
 */
export function ruleCards(state: DocqetState, rules: Rule[], nobody: string): [ReactNode, ReactNode, ReactNode] {
  const count = (v: RuleStanding) => rules.filter((r) => worstStanding(standingCounts(state, r)) === v).length;
  const unkept = rules.filter((r) => !keptBy(state, r)).length;
  const most = [...rules].sort((a, b) => knownGaps(state, b) - knownGaps(state, a))[0];
  const gaps = most ? knownGaps(state, most) : 0;
  const counts = most ? standingCounts(state, most) : null;
  return [
    <SpreadStat
      key="spread"
      label="Rules"
      term="rule"
      value={rules.length}
      parts={[
        { key: "gap", name: "not held yet", n: count("gap"), color: STANDING_COLORS.gap, href: listHref(undefined, { held: "gap" }) },
        { key: "trust", name: "held on trust", n: count("trust"), color: STANDING_COLORS.trust, href: listHref(undefined, { held: "trust" }) },
        { key: "evidence", name: "held with evidence", n: count("evidence"), color: STANDING_COLORS.evidence, href: listHref(undefined, { held: "evidence" }) },
        { key: "none", name: "kept by nothing", n: unkept, color: "text.disabled", href: listHref(undefined, { kept: "no" }) },
      ]}
      none="No rules written down yet"
    />,
    <FirstStat
      key="first"
      label="Most known gaps"
      term="gap"
      name={most && gaps ? most.name : null}
      note={most && gaps && counts ? `${plural(gaps, "known gap", "known gaps")}: not held by ${counts.gap} of ${total(counts)} following it` : undefined}
      href={most ? docHref("rule", most.id) : undefined}
      none={{ value: "None", note: "No gap says a rule isn't held" }}
    />,
    <CountStat
      key="count"
      label="Kept by nothing"
      n={unkept}
      note={`${unkept === 1 ? "Rule" : "Rules"} ${nobody} yet`}
      none="Something keeps to every rule"
      href={listHref(undefined, { kept: "no" })}
    />,
  ];
}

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

/* How a capability, mechanism or component stands on a rule it follows. */
const standingOf = (follower: Follower | undefined, rule: Rule): RuleStanding | undefined => follower?.ruleStandings[rule.id];

/*
 * A rule's item in a list, as every list of them shows it; with `follower`,
 * as it stands for that one. `tag` says which side it's on, where a list
 * holds both.
 */
export function ruleItem(state: DocqetState, rule: Rule, { follower, tag = false }: { follower?: Follower; tag?: boolean } = {}): ListItem {
  const own = standingOf(follower, rule);
  const lead = own ?? worstStanding(standingCounts(state, rule));
  const places = placesOf(rule);
  const evidence = places ? `Evidence in ${plural(places, "place", "places")}` : "No evidence";
  return {
    lead: lead ? (
      <StandingMark standing={lead} label={own ? RULE_STANDING_LABELS[own] : `At worst: ${RULE_STANDING_LABELS[lead]}`} />
    ) : (
      <RuleRoundedIcon sx={{ fontSize: 15, color: "text.secondary" }} />
    ),
    title: rule.name,
    tags: tag ? (
      <Box component="span" sx={[tagSx, { display: "inline-block" }]}>
        {SIDE_NAMES[rule.kind]}
      </Box>
    ) : undefined,
    body: rule.description?.trim() ? <Excerpt text={rule.description} lines={2} /> : undefined,
    /* How many keep to it is the figure's, so this says where it comes from, if from outside, and where its evidence is. */
    meta: rule.source ? (
      <>
        <InlineMarkdown text={rule.source} /> · {evidence}
      </>
    ) : (
      evidence
    ),
    figure: own ? (
      <Box component="span" sx={own === "gap" ? { color: "warning.main", fontWeight: 600 } : { color: "text.secondary" }}>
        {RULE_STANDING_LABELS[own]}
      </Box>
    ) : (
      <KeptWords kept={keptBy(state, rule)} gaps={knownGaps(state, rule)} />
    ),
  };
}

/* Those a follower doesn't hold first, or, with none, those something doesn't hold first; then by name. */
function byStanding(state: DocqetState, follower?: Follower) {
  const notHeld = (r: Rule) => Number(follower ? standingOf(follower, r) === "gap" : standingCounts(state, r).gap > 0);
  return (a: Rule, b: Rule) => notHeld(b) - notHeld(a) || a.name.localeCompare(b.name);
}

/*
 * Rules on a doc page's tab, as on the Rules pages: those not held first.
 * The tab's section says what they are, so the list has no title of its own.
 */
export function RuleList({ state, rules, follower }: { state: DocqetState; rules: Rule[]; follower?: Follower }) {
  const both = new Set(rules.map((r) => r.kind)).size > 1;
  return (
    <Listing
      rows={rules}
      rowKey={(r) => r.id}
      href={(r) => docHref("rule", r.id)}
      of={{ one: "rule", many: "rules" }}
      title={null}
      orders={[{ id: "standing", name: "Not held first", sort: byStanding(state, follower) }]}
      item={(r) => ruleItem(state, r, { follower, tag: both })}
      leadWidth={RULE_LEAD}
      figureWidth={RULE_FIGURE}
      empty="None written down yet."
    />
  );
}
