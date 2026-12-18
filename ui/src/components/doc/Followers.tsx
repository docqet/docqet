import Box from "@mui/material/Box";
import { RULE_STANDING_LABELS } from "../names";
import { StandingMark } from "../standing/StandingMark";
import { capabilitiesById, gapsById, type DocqetState, type Feature, type Gap, type Rule, type TechnicalDoc } from "../../state";
import { TechnicalList } from "../Technical";
import { EvidenceListing } from "./EvidenceListing";
import { RuleFeatures } from "./RuleFeatures";
import { GapLinks } from "./held";
import { CapabilityList } from "./CapabilityList";

/* Each capability that follows a product rule, as other pages list capabilities, with whether it holds to it, and where it doesn't, the gap that says so. */
export function Followers({ state, rule }: { state: DocqetState; rule: Rule }) {
  return (
    <CapabilityList
      state={state}
      capabilities={capabilitiesById(state, rule.capabilities)}
      extra={[{ id: "holds", head: "Holds", width: 150, cell: (c) => <Holds rule={rule} at={`capability:${c.id}`} gaps={gapsOn(state, rule, c)} /> }]}
      held={(c) => rule.standings[`capability:${c.id}`]}
      empty="No capability showing follows this rule yet."
    />
  );
}

/* Each feature that keeps to a product rule because its area follows it, with whether it holds to it as a whole, as on the area's page. */
export function FeatureFollowers({ state, rule, features }: { state: DocqetState; rule: Rule; features: Feature[] }) {
  return <RuleFeatures state={state} rules={[rule]} features={features} oneRule />;
}

/* Each mechanism, or each component, that follows a technical rule, as other pages list them, with whether it holds to it, as Followers does. */
export function TechnicalFollowers({ state, rule, kind, docs }: { state: DocqetState; rule: Rule; kind: TechnicalDoc["kind"]; docs: TechnicalDoc[] }) {
  return (
    <TechnicalList
      kind={kind}
      docs={docs}
      extra={[{ id: "holds", head: "Holds", width: 150, cell: (d) => <Holds rule={rule} at={`${kind}:${d.id}`} gaps={gapsOn(state, rule, d)} /> }]}
      held={(d) => rule.standings[`${kind}:${d.id}`]}
      empty={`No ${kind} showing follows this rule yet.`}
    />
  );
}

/* The gaps on a follower that say it doesn't hold to the rule yet. */
const gapsOn = (state: DocqetState, rule: Rule, follower: { gaps: string[] }) =>
  gapsById(
    state,
    rule.gaps.filter((g) => follower.gaps.includes(g)),
  );

/* Whether one follower, named by its reference, `at`, holds to the rule, and any gap that says it doesn't yet, linking to its page. */
function Holds({ rule, at, gaps }: { rule: Rule; at: string; gaps: Gap[] }) {
  const standing = rule.standings[at];
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      <Box component="span" sx={{ display: "inline-flex", alignItems: "flex-start", gap: 0.75, whiteSpace: "nowrap" }}>
        <StandingMark standing={standing} label={RULE_STANDING_LABELS[standing]} />
        {RULE_STANDING_LABELS[standing]}
      </Box>
      {gaps.length ? <GapLinks gaps={gaps} /> : null}
    </Box>
  );
}

/* The places that verify or implement a rule, under what each is evidence for where any say. */
export function RuleEvidence({ state, rule }: { state: DocqetState; rule: Rule }) {
  return (
    <>
      <Box component="p" sx={{ maxWidth: 760, mb: 2, fontSize: 13.5, lineHeight: 1.55, color: "text.secondary" }}>
        Where the code says it verifies or implements this rule, and what that applies to. It&rsquo;s optional: with none, the rule holds on trust, unless a gap
        says otherwise.
      </Box>
      <EvidenceListing state={state} evidence={rule.evidence} />
    </>
  );
}
