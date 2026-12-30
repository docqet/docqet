// docqet:implements capability:see-which-features-keep-to-an-areas-rules
import Box from "@mui/material/Box";
import { Excerpt } from "../markdown/Markdown";
import { StandingMark } from "../standing/StandingMark";
import { RULE_STANDING_LABELS, plural } from "../names";
import { DocLink, KindIcon, byName } from "../indexParts";
import { Listing, type ListFilter, type ListGroup, type ListItem, type ListOrder } from "../list/Listing";
import { docHref } from "../../routes";
import { featureGapsOn, find, type DocqetState, type Feature, type Rule, type RuleStanding } from "../../state";
import { RULE_LEAD } from "./RuleList";
import { GapLinks, heldFilter, heldOrder, heldRank } from "./held";

/* One feature keeping to one rule. */
type Pair = { rule: Rule; feature: Feature; standing: RuleStanding };

/* How many of a rule's places are evidence for a feature: those for everything, and those for it, its area or any of its started capabilities, since a draft claims nothing. */
function placesFor(state: DocqetState, { rule, feature }: Pair): number {
  const started = feature.capabilities.filter((id) => find(state.capabilities, id)?.stability);
  const about = new Set([`feature:${feature.id}`, `area:${feature.area}`, ...started.map((id) => `capability:${id}`)]);
  return [...rule.evidence.verifies, ...rule.evidence.implements].filter((p) => !p.scope?.length || p.scope.some((s) => about.has(s))).length;
}

const heldOf = (rows: Pair[]) => `${rows.filter((p) => p.standing !== "gap").length} of ${rows.length} held`;
const notHeld = (rows: Pair[]) => rows.filter((p) => p.standing === "gap").length;
const byHeld = (a: Pair, b: Pair) => heldRank(a.standing) - heldRank(b.standing);
const byRule = (a: Pair, b: Pair) => byName(a.rule, b.rule);
const byFeature = (a: Pair, b: Pair) => byName(a.feature, b.feature);

/* Under each rule, or each feature, the one with the most not held first, each saying how many of its own are held, whatever the filters leave of `all`. */
function under(kind: "rule" | "feature", all: Pair[]): ListOrder<Pair, ListGroup<Pair>> {
  const inner = kind === "rule" ? byFeature : byRule;
  return {
    id: kind,
    name: kind === "rule" ? "Rule" : "Feature",
    note: `Under each ${kind}, the one with the most not held first.`,
    groups: (rows) => {
      const held = new Map<string, Pair[]>();
      for (const p of rows) held.set(p[kind].id, [...(held.get(p[kind].id) ?? []), p]);
      return [...held.values()]
        .sort((a, b) => notHeld(b) - notHeld(a) || byName(a[0][kind], b[0][kind]))
        .map((these) => {
          const { id, name } = these[0][kind];
          const whole = all.filter((p) => p[kind].id === id);
          return {
            key: `${kind}:${id}`,
            head: <DocLink kind={kind} id={id} name={name} />,
            figure: (
              <Box component="span" sx={{ fontSize: 13, color: "text.secondary" }}>
                {heldOf(whole)}
              </Box>
            ),
            rows: these.sort((a, b) => byHeld(a, b) || inner(a, b)),
            here: kind,
            href: docHref(kind, id),
          };
        });
    },
  };
}

/*
 * The features that keep to some rules because their area follows them, a row
 * for each feature on each rule, with how it holds: on an area's page for all
 * of its rules, and on a rule's for that one. Never a column for each
 * feature, since an area can have any number. Grouped by how each is held,
 * so what's left to do comes first, by rule or by feature, and a row leaves
 * out whichever its band, or the page, says. A feature with nothing started
 * claims nothing, so it has no rows.
 */
export function RuleFeatures({ state, rules, features, oneRule = false }: { state: DocqetState; rules: Rule[]; features: Feature[]; oneRule?: boolean }) {
  const pairs = rules.flatMap((rule) =>
    features.flatMap((feature): Pair[] => {
      const standing = rule.standings[`feature:${feature.id}`];
      return standing ? [{ rule, feature, standing }] : [];
    }),
  );
  const started = [...new Map(pairs.map((p) => [p.feature.id, p.feature])).values()].sort(byName);
  const standing = (p: Pair) => p.standing;
  const featureFilter: ListFilter<Pair> = {
    id: "feature",
    label: "Feature",
    values: started.map((f) => f.id),
    name: (v) => find(state.features, v)?.name ?? v,
    of: (p) => p.feature.id,
  };
  /* A row is named for its rule, unless that's said already, when it's named for its feature. */
  const named = (here?: string) => (oneRule || here === "rule" ? "feature" : "rule");
  const item = (p: Pair, { here }: { here?: string }): ListItem => {
    const kind = named(here);
    const doc = p[kind];
    const gaps = p.standing === "gap" ? featureGapsOn(state, p.feature, p.rule) : [];
    const places = placesFor(state, p);
    return {
      lead: <StandingMark standing={p.standing} label={RULE_STANDING_LABELS[p.standing]} />,
      title: (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
          <KindIcon kind={kind} />
          {doc.name}
        </Box>
      ),
      /* Under a rule's band every feature's own words would only be in the way. */
      body: here !== "rule" && doc.description ? <Excerpt text={doc.description} lines={1} /> : undefined,
      meta: (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
          {kind === "rule" && here !== "feature" ? (
            <>
              <DocLink kind="feature" id={p.feature.id} name={p.feature.name} sx={{ fontSize: 12.5, fontWeight: 550, gap: "5px" }} />·
            </>
          ) : null}
          {places ? `Evidence in ${plural(places, "place", "places")}` : "No evidence"}
        </Box>
      ),
      figure:
        here === "held" ? undefined : (
          <Box component="span" sx={p.standing === "gap" ? { color: "warning.main", fontWeight: 600 } : { color: "text.secondary" }}>
            {RULE_STANDING_LABELS[p.standing]}
          </Box>
        ),
      under: gaps.length ? <GapLinks gaps={gaps} /> : undefined,
    };
  };
  return (
    <Listing
      rows={pairs}
      rowKey={(p) => `${p.rule.id}:${p.feature.id}`}
      href={(p, { here }) => docHref(named(here), p[named(here)].id)}
      of={oneRule ? { one: "feature", many: "features" } : { one: "rule or feature", many: "rules and features", none: "No rule or feature matches." }}
      title={null}
      search={(p) => `${p.feature.name} ${p.feature.id}${oneRule ? "" : ` ${p.rule.name} ${p.rule.id} ${p.rule.description ?? ""}`}`}
      filters={[heldFilter(standing), ...(oneRule ? [] : [featureFilter])]}
      orders={
        oneRule
          ? [heldOrder(standing, byFeature), { id: "name", name: "Name", note: "By name.", sort: byFeature }]
          : [heldOrder(standing, (a, b) => byRule(a, b) || byFeature(a, b)), under("rule", pairs), under("feature", pairs)]
      }
      item={item}
      leadWidth={RULE_LEAD}
      empty={oneRule ? "No feature showing keeps to this rule yet." : "None of its features are started, so nothing is claimed of them yet."}
    />
  );
}
