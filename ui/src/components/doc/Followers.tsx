import Box from "@mui/material/Box";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import { RULE_STANDING_LABELS } from "../names";
import { Excerpt } from "../markdown/Markdown";
import { StandingMark } from "../standing/StandingMark";
import { docHref } from "../../routes";
import { Empty, Section } from "../shell/layout";
import { capabilitiesById, gapsById, type Capability, type DocqetState, type Rule, type TechnicalDoc } from "../../state";
import { TechnicalList } from "../Technical";
import { EvidenceList } from "./EvidenceList";
import { CapabilityList } from "./CapabilityList";

/* Each capability that follows a product rule, as other pages list capabilities, with whether it holds to it, and where it doesn't, the gap that says so. */
export function Followers({ state, rule }: { state: DocqetState; rule: Rule }) {
  return (
    <CapabilityList
      state={state}
      capabilities={capabilitiesById(state, rule.capabilities)}
      extra={[{ id: "holds", head: "Holds", width: 150, cell: (c) => <Holds state={state} rule={rule} at={`capability:${c.id}`} follower={c} /> }]}
      empty="No capability showing follows this rule yet."
    />
  );
}

/* Each mechanism, or each component, that follows a technical rule, as other pages list them, with whether it holds to it, as Followers does. */
export function TechnicalFollowers({ state, rule, kind, docs }: { state: DocqetState; rule: Rule; kind: TechnicalDoc["kind"]; docs: TechnicalDoc[] }) {
  return (
    <TechnicalList
      kind={kind}
      docs={docs}
      extra={[{ id: "holds", head: "Holds", width: 150, cell: (d) => <Holds state={state} rule={rule} at={`${kind}:${d.id}`} follower={d} /> }]}
      empty={`No ${kind} showing follows this rule yet.`}
    />
  );
}

/* Whether one follower, named by its reference, `at`, holds to the rule, and any gap that says it doesn't yet, linking to its page. */
function Holds({ state, rule, at, follower }: { state: DocqetState; rule: Rule; at: string; follower: Capability | TechnicalDoc }) {
  const standing = rule.standings[at];
  const gaps = gapsById(
    state,
    rule.gaps.filter((g) => follower.gaps.includes(g)),
  );
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      <Box component="span" sx={{ display: "inline-flex", alignItems: "flex-start", gap: 0.75, whiteSpace: "nowrap" }}>
        <StandingMark standing={standing} label={RULE_STANDING_LABELS[standing]} />
        {RULE_STANDING_LABELS[standing]}
      </Box>
      {gaps.map((g) => (
        <Box
          component="a"
          key={g.id}
          href={docHref("gap", g.id)}
          sx={{
            display: "block",
            px: 1.25,
            py: 0.75,
            fontSize: 13,
            fontWeight: 400,
            color: "text.primary",
            textDecoration: "none",
            borderLeft: 2,
            borderColor: "warning.main",
            bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 6%, transparent)`,
            borderRadius: "0 6px 6px 0",
            "&:hover": { bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 12%, transparent)` },
          }}
        >
          <Excerpt text={g.name} lines={2} />
        </Box>
      ))}
    </Box>
  );
}

const VERBS = [
  { verb: "verifies", title: "Verified by", icon: <FactCheckOutlinedIcon sx={{ fontSize: 15 }} /> },
  { verb: "implements", title: "Implemented by", icon: <CodeRoundedIcon sx={{ fontSize: 15 }} /> },
] as const;

/* The places that verify or implement a rule. It's the rule's own evidence, wherever it applies. */
export function RuleEvidence({ state, rule }: { state: DocqetState; rule: Rule }) {
  return (
    <>
      <Box component="p" sx={{ maxWidth: 760, mb: 2, fontSize: 13.5, lineHeight: 1.55, color: "text.secondary" }}>
        Places in the repository annotated as verifying or implementing this rule. Evidence is optional: where there's none, the rule holds on trust, unless a
        gap says otherwise. It's the rule's evidence, so it counts for everything that follows it.
      </Box>
      {VERBS.map(({ verb, title, icon }) => (
        <Section key={verb} title={title} count={rule.evidence[verb].length}>
          {rule.evidence[verb].length ? <EvidenceList state={state} places={rule.evidence[verb]} icon={icon} /> : <Empty>None.</Empty>}
        </Section>
      ))}
    </>
  );
}
