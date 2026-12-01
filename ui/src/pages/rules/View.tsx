// docqet:implements capability:language
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { ConceptChips } from "../../components/Concepts";
import { RULE_STANDING_LABELS, plural } from "../../components/names";
import { CapabilityStability } from "../../components/CapabilityLabel";
import { Excerpt, InlineMarkdown } from "../../components/markdown/Markdown";
import { StandingMark } from "../../components/standing/StandingMark";
import { Term } from "../../components/term/Term";
import { ProjectIcon } from "../../components/shell/ProductPicker";
import { docHref, type Route } from "../../routes";
import { Empty, PageHeader, Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { byFeature, contradictionsOf, find, gapsById, projectName, type Capability, type DocqetState, type Rule } from "../../state";
import { Crumb, DocView, SectionCrumb, TrailSep, docGo, faintSx, tabHref, type DocGo } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import {
  DocBody,
  RelatedGroup,
  areasOfFeatures,
  featuresOfCapabilities,
  relatedAreas,
  relatedConstraints,
  relatedFeatures,
  relatedInitiatives,
} from "../../components/doc/Related";
/* EvidenceList's rules, until it's styled in place. */
import { EvidenceList } from "../../components/doc/EvidenceList";
import { Missing } from "../../components/doc/Missing";
import { InitiativeTags, initiativesOf } from "../../components/Initiatives";

/* A rule's page, or what shows when it isn't in the projects showing. */
export default function RulePage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const rule = find(state.rules, id);
  if (!rule) return <Missing kind="rule" id={id} />;
  return <RuleView rule={rule} route={route} {...docGo(state)} />;
}

/*
 * A rule, laid out as every doc page is: what must always hold, and does
 * it? First where it sits in the language, its name and sentence, and
 * whether the capabilities that follow it hold to it, each figure saying in
 * a few words why. Then, beside its tabs, what it's related to: the
 * concepts it's in the words of, the constraints it respects, the features
 * and areas of the capabilities that follow it, and their initiatives. Its
 * first tab is what it is, its fields and body; the rest are where it
 * applies and the evidence that it holds.
 */
function RuleView({ rule, route, ...go }: DocGo & { rule: Rule; route: Route }) {
  const { state, onConcept } = go;
  const following = rule.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const features = featuresOfCapabilities(state, following);
  const notHeld = following.filter((c) => rule.standings[c.id] === "gap");
  const held = following.length - notHeld.length;
  const withEvidence = following.filter((c) => rule.standings[c.id] === "evidence").length;
  const concepts = rule.concepts.flatMap((cid) => find(state.concepts, cid) ?? []);
  const respects = rule.respects.flatMap((cid) => find(state.constraints, cid) ?? []);
  const places = rule.evidence.verifies.length + rule.evidence.implements.length;
  const written = rule.from.filter((f) => f.body.trim());
  const description = rule.from.find((f) => f.description?.trim())?.description;

  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "applies", label: "Applies to", count: following.length },
    { id: "evidence", label: <Term id="evidence" />, count: places },
  ];
  const tab = currentTab(route, tabs);

  return (
    <DocView title={rule.name} route={route}>
      <RuleHeader
        state={state}
        rule={rule}
        lede={description ? <InlineMarkdown text={description} /> : written.length ? <Excerpt text={written[0].body} lines={3} /> : undefined}
        stats={
          <>
            <Stat
              label="Held"
              value={following.length ? `${held} of ${following.length}` : "—"}
              note={
                !following.length
                  ? "Nothing follows it yet"
                  : !held
                    ? "None of them holds to it yet"
                    : withEvidence
                      ? "With evidence"
                      : "On trust: nothing points at it as evidence"
              }
              tone={following.length && !notHeld.length ? "ok" : undefined}
              href={following.length ? tabHref("applies") : undefined}
            />
            <Stat
              label="Not held"
              value={notHeld.length}
              note={notHeld.length ? `A gap says so in ${plural(notHeld.length, "capability", "capabilities")}` : "No gap names it"}
              tone={notHeld.length ? "warn" : undefined}
              href={notHeld.length ? tabHref("applies") : undefined}
            />
          </>
        }
      />
      <DocBody
        related={
          <>
            {concepts.length ? (
              <RelatedGroup label="Uses" term="concept">
                <ConceptChips concepts={concepts} onOpen={onConcept} />
              </RelatedGroup>
            ) : null}
            <RelatedGroup label="Respects" term="constraint" items={relatedConstraints(respects)} />
            <RelatedGroup label="Features" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup label="Areas" term="area" items={relatedAreas(areasOfFeatures(state, features))} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, following))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="rule" doc={rule} />
        ) : tab === "applies" ? (
          <AppliesTo state={state} rule={rule} />
        ) : (
          <RuleEvidence state={state} rule={rule} />
        )}
      </DocBody>
    </DocView>
  );
}

/*
 * The top of a rule's page, as DocHeader lays out every other doc's: a
 * rule isn't one of DocHeader's kinds, so it's laid out here the same way.
 * Its trail, Language then Rules, and its project where only one defines
 * it; its kind, name and sentence; its figures; and any contradictions, as
 * a callout under it.
 */
function RuleHeader({ state, rule, lede, stats }: { state: DocqetState; rule: Rule; lede: ReactNode; stats: ReactNode }) {
  const findings = contradictionsOf(state, "rule", rule.id);
  const project = rule.from.length === 1 && state.projects.length > 1 ? projectName(state, rule.from[0].project) : null;
  return (
    <>
      <PageHeader
        trail={
          <>
            <SectionCrumb section="language" label="Language" />
            <TrailSep />
            <SectionCrumb section="language" label="Rules" tab="rules" />
            {project ? (
              <>
                <Box component="span" sx={faintSx}>
                  ·
                </Box>
                <Crumb icon={<ProjectIcon size={14} />}>{project}</Crumb>
              </>
            ) : null}
          </>
        }
        kind={
          <>
            <RuleRoundedIcon sx={{ fontSize: 18, color: "text.secondary" }} />
            <Term id="rule" />
          </>
        }
        title={rule.name}
        lede={lede}
        stats={stats}
      />
      {findings.map((p) => (
        <Box
          component="p"
          key={p.message}
          sx={{
            display: "flex",
            alignItems: "flex-start",
            gap: 1,
            mt: -1,
            mb: 2.5,
            px: 1.5,
            py: 1.25,
            fontSize: 13,
            lineHeight: 1.45,
            color: "warning.main",
            bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 9%, transparent)`,
            border: 1,
            borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 30%, transparent)`,
            borderRadius: "8px",
          }}
        >
          <WarningAmberRoundedIcon sx={{ fontSize: 17, flex: "none", mt: "1px" }} />
          {p.message}
        </Box>
      ))}
    </>
  );
}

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

/* Each capability that follows the rule, by feature, with whether it holds to it, and where it doesn't, the gap that says so. */
function AppliesTo({ state, rule }: { state: DocqetState; rule: Rule }) {
  const groups = byFeature(state, rule.capabilities);
  if (!groups.length) return <Empty>No capability showing follows this rule yet.</Empty>;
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
              <Follower key={c.id} state={state} rule={rule} capability={c} />
            ))}
          </Box>
        </Section>
      ))}
    </>
  );
}

/* One capability that follows the rule: whether it holds to it, its level and initiatives, and any gap that says it doesn't hold yet. */
function Follower({ state, rule, capability }: { state: DocqetState; rule: Rule; capability: Capability }) {
  const standing = rule.standings[capability.id];
  const gaps = gapsById(
    state,
    rule.gaps.filter((g) => capability.gaps.includes(g)),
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
        {/* A gap that says it doesn't hold to the rule yet, linking to its page. */}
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

/* The places that verify or implement the rule. It's the rule's, wherever it applies. */
function RuleEvidence({ state, rule }: { state: DocqetState; rule: Rule }) {
  return (
    <>
      <Box component="p" sx={{ maxWidth: 760, mb: 2, fontSize: 13.5, lineHeight: 1.55, color: "text.secondary" }}>
        Places in the repository annotated as verifying or implementing this rule. Evidence is optional: where there's none, the rule holds on trust, unless a
        gap says otherwise. It's the rule's evidence, so it counts for every capability that follows it.
      </Box>
      {VERBS.map(({ verb, title, icon }) => (
        <Section key={verb} title={title} count={rule.evidence[verb].length}>
          {rule.evidence[verb].length ? <EvidenceList state={state} places={rule.evidence[verb]} icon={icon} /> : <Empty>None.</Empty>}
        </Section>
      ))}
    </>
  );
}
