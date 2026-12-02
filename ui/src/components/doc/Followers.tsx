import Box from "@mui/material/Box";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import { RULE_STANDING_LABELS } from "../names";
import { Excerpt } from "../markdown/Markdown";
import { StandingMark } from "../standing/StandingMark";
import { docHref } from "../../routes";
import { Empty, Section } from "../shell/layout";
import { capabilitiesById, gapsById, type Capability, type DocqetState, type Evidence, type RuleStanding } from "../../state";
import { EvidenceList } from "./EvidenceList";
import { CapabilityTable } from "./CapabilityTable";

/*
 * What capabilities follow, a rule or a constraint, as its page lists it:
 * how each capability that follows it stands on it, by the capability's ID,
 * the gaps that say one doesn't hold to it yet, and its evidence, which is
 * its own wherever it applies.
 */
export type Followed = { standings: Record<string, RuleStanding>; gaps: string[]; evidence: Evidence };

/* Each capability that follows a rule or constraint, as other pages list capabilities across features, with whether it holds to it, and where it doesn't, the gap that says so. */
export function Followers({ state, followed, capabilities, empty }: { state: DocqetState; followed: Followed; capabilities: string[]; empty: string }) {
  const following = capabilitiesById(state, capabilities);
  if (!following.length) return <Empty>{empty}</Empty>;
  return (
    <CapabilityTable
      state={state}
      capabilities={following}
      features
      column={{ title: "Holds", cell: (c) => <Holds state={state} followed={followed} capability={c} /> }}
    />
  );
}

/* Whether one capability holds to it, and any gap that says it doesn't yet, linking to its page. */
function Holds({ state, followed, capability }: { state: DocqetState; followed: Followed; capability: Capability }) {
  const standing = followed.standings[capability.id];
  const gaps = gapsById(
    state,
    followed.gaps.filter((g) => capability.gaps.includes(g)),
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

/* The places that verify or implement a rule or constraint. It's its own, wherever it applies. */
export function FollowedEvidence({ state, followed, kind }: { state: DocqetState; followed: Followed; kind: "rule" | "constraint" }) {
  return (
    <>
      <Box component="p" sx={{ maxWidth: 760, mb: 2, fontSize: 13.5, lineHeight: 1.55, color: "text.secondary" }}>
        Places in the repository annotated as verifying or implementing this {kind}. Evidence is optional: where there's none, the {kind} holds on trust, unless
        a gap says otherwise. It's the {kind}'s evidence, so it counts for every capability that follows it.
      </Box>
      {VERBS.map(({ verb, title, icon }) => (
        <Section key={verb} title={title} count={followed.evidence[verb].length}>
          {followed.evidence[verb].length ? <EvidenceList state={state} places={followed.evidence[verb]} icon={icon} /> : <Empty>None.</Empty>}
        </Section>
      ))}
    </>
  );
}
