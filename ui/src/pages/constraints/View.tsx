// docqet:implements capability:constraints
import Box from "@mui/material/Box";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { Term } from "../../components/term/Term";
import { plural } from "../../components/names";
import { TechnicalRows } from "../../components/Technical";
import { byFeature, capabilitiesById, find, gapsById, respecting, tradeoffsById, type Constraint, type DocqetState, type Evidence } from "../../state";
import { sectionHref, type Route } from "../../routes";
import { Empty, Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { cardSx, DocHeader, DocView, SectionCrumb, docGo, lineSx, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { RuleTable } from "../../components/doc/RuleTable";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";
import { relatedGaps, relatedTradeoffs } from "../../components/left/LeftDoc";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedFeatures, relatedInitiatives, relatedProblems } from "../../components/doc/Related";
import { DragFigure, ExposureWhy, MaturityWhy, ReadinessFigure, ReadinessWhy, WHY_TAB, WhySection, whyHref } from "../../components/doc/Standing";

/* A constraint's page, or what shows when it isn't in the projects showing. */
export default function ConstraintView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const constraint = find(state.constraints, id);
  if (!constraint) return <Missing kind="constraint" id={id} />;
  return <ConstraintPage constraint={constraint} route={route} {...docGo(state)} />;
}

/* How many places are evidence for something: annotated as implementing it, or as verifying it. */
const placesOf = (evidence: Evidence) => evidence.implements.length + evidence.verifies.length;

/* Each thing once, by its ID, in the order first seen. */
const once = <T extends { id: string }>(items: T[]) => [...new Map(items.map((i) => [i.id, i])).values()];

/*
 * A constraint, laid out as every doc page is: under Constraints, what it
 * is and where it comes from; whether it's kept, by how many rules and
 * whatever else respects it, and whether any of it has evidence; how ready
 * what it bears on is; and the biggest risk to that. Beside its tabs,
 * always in sight, the problems it applies to, the areas and features
 * respecting it, the initiatives they're in, the tradeoffs made by what
 * respects it, and the gaps in what respects it, riskiest first. Its tabs:
 * what it is; the rules, capabilities, mechanisms and components that
 * respect it, then every capability it bears on in one list, least ready
 * first; its steps, with what's open that no step covers (only what
 * someone using it would notice); and why it stands where it does.
 * Everything on it counts only the capabilities it bears on: those
 * following its rules, and those its mechanisms apply to. One nothing
 * respects says so.
 */
export function ConstraintPage({ constraint, route, ...go }: DocPageProps & { constraint: Constraint }) {
  const { state } = go;
  const rules = constraint.rules.flatMap((id) => find(state.rules, id) ?? []);
  const mechanisms = constraint.mechanisms.flatMap((id) => find(state.mechanisms, id) ?? []);
  const ofType = (type: string) => constraint.respectedBy.filter((ref) => ref.startsWith(`${type}:`)).map((ref) => ref.slice(type.length + 1));
  const respectingCapabilities = capabilitiesById(state, ofType("capability"));
  const components = ofType("component").flatMap((id) => find(state.components, id) ?? []);
  const problems = constraint.problems.flatMap((id) => find(state.problems, id) ?? []);
  const capabilities = capabilitiesById(state, constraint.capabilities);
  const features = byFeature(state, constraint.capabilities).flatMap((g) => g.feature ?? []);
  const areas = areasOfFeatures(state, features);
  const readiness = constraint.readiness;
  const open = openAcross(state, capabilities, readiness, constraint, false);
  const best = readiness.steps[0] ?? null;
  const name = constraint.name;
  const of = `what keeps to “${name}”`;
  const count = respecting(constraint);
  /* What respects it, each with its evidence, and what that has made and left open. */
  const keepers = [...rules, ...respectingCapabilities, ...mechanisms, ...components];
  const evidenced = keepers.filter((k) => placesOf(k.evidence)).length;
  const built = [...respectingCapabilities, ...mechanisms, ...components];
  const tradeoffs = once(built.flatMap((d) => tradeoffsById(state, d.tradeoffs)));
  const threats = once([...rules, ...built].flatMap((d) => gapsById(state, d.gaps))).sort((a, b) => b.risk.score - a.risk.score);
  const keptBy = [
    plural(rules.length, "rule", "rules"),
    plural(respectingCapabilities.length, "capability", "capabilities"),
    plural(mechanisms.length, "mechanism", "mechanisms"),
    plural(components.length, "component", "components"),
  ].filter((p) => !p.startsWith("0 "));
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "respects", label: "What respects it", term: "rule" as const, count },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
    WHY_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("constraint", constraint, go));
  const tab = currentTab(route, tabs, landing);
  const onWhy = tab === WHY_TAB.id;
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="constraint"
        doc={constraint}
        trail={<SectionCrumb section="constraints" label="Constraints" />}
        stats={
          <>
            <Stat
              label="Kept?"
              value={keptBy.length ? keptBy.length > 1 ? <span className="stat-name">{keptBy.join(", ")}</span> : keptBy[0] : "Nothing yet"}
              note={
                !keepers.length
                  ? "Nothing says it keeps to it"
                  : !evidenced
                    ? "No evidence yet"
                    : evidenced === keepers.length
                      ? keepers.length === 1
                        ? "With evidence"
                        : "All with evidence"
                      : `${evidenced} of ${keepers.length} with evidence`
              }
              tone={keepers.length ? undefined : "warn"}
              href={tabHref("respects")}
            />
            <ReadinessFigure readiness={readiness} of={`Readiness of ${of}`} href={whyHref(onWhy, "readiness")} />
            <DragFigure readiness={readiness} exposure={constraint.exposure} whyHref={whyHref(onWhy, "exposure")} label="Biggest risk to it" />
          </>
        }
        under={
          constraint.source ? (
            <Box
              sx={{
                maxWidth: 760,
                mt: -1,
                mb: 3,
                px: 1.75,
                py: 1.25,
                fontSize: 14,
                lineHeight: 1.5,
                bgcolor: "constraint.soft",
                borderLeft: 3,
                borderColor: "constraint.main",
                borderRadius: "4px",
              }}
            >
              <Box component="span" sx={{ display: "block", typography: "overline", color: "text.secondary" }}>
                Where it comes from
              </Box>
              <InlineMarkdown text={constraint.source} />
            </Box>
          ) : undefined
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Applies to" term="problem" items={relatedProblems(problems)}>
              {constraint.applies ? (
                <Box
                  component="a"
                  href={sectionHref("problems")}
                  sx={{ fontSize: 13, color: "text.secondary", textDecoration: "none", "&:hover": { color: "primary.main" } }}
                >
                  Every problem in its {constraint.applies}
                </Box>
              ) : null}
            </RelatedGroup>
            <RelatedGroup label="Respected in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Respected by" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
            <RelatedGroup label="Tradeoffs that keep it" term="tradeoff" items={relatedTradeoffs(tradeoffs)} />
            <RelatedGroup label="Gaps that threaten it" term="gap" items={relatedGaps(threats)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="constraint" doc={constraint} />
        ) : tab === "respects" ? (
          <>
            {rules.length ? (
              <Section title={<Term id="rule">Rules</Term>} count={rules.length} note="The software's promises that keep to it.">
                <RuleTable rules={rules} evidenceFirst />
              </Section>
            ) : null}
            {respectingCapabilities.length ? (
              <Section
                title={<Term id="capability">Capabilities</Term>}
                count={respectingCapabilities.length}
                note="Results the product produces that keep to it themselves."
              >
                <CapabilityTable state={state} capabilities={respectingCapabilities} />
              </Section>
            ) : null}
            {mechanisms.length ? (
              <Section title={<Term id="mechanism">Mechanisms</Term>} count={mechanisms.length} note="How it's built to keep to it.">
                <Box sx={cardSx}>
                  <TechnicalRows state={state} docs={mechanisms} />
                </Box>
              </Section>
            ) : null}
            {components.length ? (
              <Section title={<Term id="component">Components</Term>} count={components.length} note="Parts of the code built to keep to it.">
                <Box sx={cardSx}>
                  <TechnicalRows state={state} docs={components} />
                </Box>
              </Section>
            ) : null}
            {capabilities.length ? (
              <Section
                title="What it bears on"
                term="capability"
                count={capabilities.length}
                note="The capabilities following its rules, and those its mechanisms apply to, in whichever feature, least ready first."
              >
                <CapabilityTable state={state} capabilities={capabilities} features />
              </Section>
            ) : count ? (
              <Section title="What it bears on" term="capability">
                <Box component="p" sx={lineSx}>
                  No capability follows the rules that respect it, and no mechanism that respects it applies to one yet.
                </Box>
              </Section>
            ) : null}
            {!count ? <Empty>Nothing respects it yet: no rule, capability, mechanism or component says it keeps to it.</Empty> : null}
          </>
        ) : tab === STEPS_TAB ? (
          <StepsTab
            {...go}
            readiness={readiness}
            forRef={`constraint:${constraint.id}`}
            open={open}
            here={constraint}
            nothing="Nothing open: no open decisions or product gaps are written down in what keeps to it."
          />
        ) : (
          <WhySection>
            <ReadinessWhy readiness={readiness} best={best} />
            <MaturityWhy
              capabilities={capabilities}
              note="Each started capability it bears on scores by its level, and counts by its weight, so what's stable counts most."
            />
            <ExposureWhy readiness={readiness} exposure={constraint.exposure} />
          </WhySection>
        )}
      </DocBody>
    </DocView>
  );
}
