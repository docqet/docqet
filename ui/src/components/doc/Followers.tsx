import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import { RULE_STANDING_LABELS } from "../names";
import { CapabilityStability } from "../CapabilityLabel";
import { Excerpt } from "../markdown/Markdown";
import { StandingMark } from "../standing/StandingMark";
import { InitiativeTags } from "../Initiatives";
import { docHref } from "../../routes";
import { Empty, Section } from "../shell/layout";
import { byFeature, gapsById, type Capability, type DocqetState, type Evidence, type RuleStanding } from "../../state";
import { EvidenceList } from "./EvidenceList";

/*
 * What capabilities follow, a rule or a constraint, as its page lists it:
 * how each capability that follows it stands on it, by the capability's ID,
 * the gaps that say one doesn't hold to it yet, and its evidence, which is
 * its own wherever it applies.
 */
export type Followed = { standings: Record<string, RuleStanding>; gaps: string[]; evidence: Evidence };

/* A list of rows in a card, each ruled off from the one before. */
const listSx: SystemStyleObject<Theme> = {
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
  "& > li + li": { borderTop: 1, borderColor: "divider" },
};

/* A row: its mark or icon, then what it is, and anything at its right. */
const rowSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "flex-start",
  gap: 1.25,
  px: 1.75,
  py: 1.5,
  "& > svg": { flex: "none", mt: "2px" },
};

const rowMainSx: SystemStyleObject<Theme> = { display: "flex", flexDirection: "column", gap: 0.5, flex: 1, minWidth: 0 };

const nameSx: SystemStyleObject<Theme> = { fontWeight: 600, color: "inherit", textDecoration: "none", "&:hover": { color: "primary.main" } };

const rowNoteSx: SystemStyleObject<Theme> = { fontSize: 13, color: "text.secondary" };

/* Each capability that follows a rule or constraint, by feature, with whether it holds to it, and where it doesn't, the gap that says so. */
export function Followers({ state, followed, capabilities, empty }: { state: DocqetState; followed: Followed; capabilities: string[]; empty: string }) {
  const groups = byFeature(state, capabilities);
  if (!groups.length) return <Empty>{empty}</Empty>;
  return (
    <>
      {groups.map(({ feature, capabilities }) => (
        <Section
          key={feature?.id ?? ""}
          title={feature ? <a href={docHref("feature", feature.id)}>{feature.name}</a> : "In no feature"}
          count={capabilities.length}
        >
          <Box component="ul" sx={listSx}>
            {capabilities.map((c) => (
              <Follower key={c.id} state={state} followed={followed} capability={c} />
            ))}
          </Box>
        </Section>
      ))}
    </>
  );
}

/* One capability that follows it: whether it holds to it, its level and initiatives, and any gap that says it doesn't hold yet. */
function Follower({ state, followed, capability }: { state: DocqetState; followed: Followed; capability: Capability }) {
  const standing = followed.standings[capability.id];
  const gaps = gapsById(
    state,
    followed.gaps.filter((g) => capability.gaps.includes(g)),
  );
  return (
    <Box component="li" sx={rowSx}>
      <Box component="span" sx={{ display: "inline-flex", flex: "none" }}>
        <StandingMark standing={standing} label={RULE_STANDING_LABELS[standing]} />
      </Box>
      <Box component="span" sx={rowMainSx}>
        <Box component="span" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px" }}>
          <Box component="a" href={docHref("capability", capability.id)} sx={nameSx}>
            {capability.name}
          </Box>
          <CapabilityStability level={capability.stability} name={capability.name} />
          <InitiativeTags state={state} ids={capability.initiatives} />
        </Box>
        <Box component="span" sx={rowNoteSx}>
          {RULE_STANDING_LABELS[standing]}
        </Box>
        {/* A gap that says it doesn't hold to it yet, linking to its page. */}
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
