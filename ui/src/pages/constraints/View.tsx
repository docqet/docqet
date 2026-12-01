// docqet:implements capability:constraints
import Box from "@mui/material/Box";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { Term } from "../../components/term/Term";
import { NAMES } from "../../components/names";
import { TechnicalRows } from "../../components/Technical";
import { byFeature, capabilitiesById, find, respecting, type Constraint, type DocqetState } from "../../state";
import { MaturityStat } from "../../components/indexParts";
import { docHref, type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { cardSx, Crumb, DocHeader, DocView, SectionCrumb, docGo, levelsSx, lineSx, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, OpenTab } from "../../components/doc/Open";
import { StepsList, STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { ReadinessFor } from "../../components/doc/ReadinessParts";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { RuleTable } from "../../components/doc/RuleTable";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedFeatures, relatedInitiatives, relatedProblems } from "../../components/doc/Related";
import { ExposureFigure, ExposureWhy, MaturityWhy, ReadinessFigure, ReadinessWhy, WhySection, whyHref } from "../../components/doc/Standing";

/* A constraint's page, or what shows when it isn't in the projects showing. */
export default function ConstraintView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const constraint = find(state.constraints, id);
  if (!constraint) return <Missing kind="constraint" id={id} />;
  return <ConstraintPage constraint={constraint} route={route} {...docGo(state)} />;
}

/*
 * A constraint, laid out as every doc page is: under Constraints, what it
 * is and where it comes from, and how ready what keeps to it is, its
 * maturity and exposure, each saying in a few words what causes it. Beside
 * its tabs, always in sight, the problems it applies to, the areas and
 * features that keep to it, and the initiatives they're in. Its first tab
 * is what it is and why what keeps to it stands where it does; then the
 * rules, capabilities, mechanisms and components that respect it, with how
 * ready each feature that keeps to it is and the capabilities it bears on,
 * and their steps and what's open in them (only what someone using it
 * would notice). Everything on it counts only the capabilities it bears
 * on: those following its rules, and those its mechanisms apply to. One
 * nothing respects says so.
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
  const open = openAcross(capabilities, readiness, undefined, false);
  const best = readiness.steps[0] ?? null;
  const name = constraint.name;
  const of = `what keeps to “${name}”`;
  const count = respecting(constraint);
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "overview", label: "Overview" },
    { id: "respects", label: "What respects it", term: "rule" as const, count },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
  ];
  const tab = currentTab(route, tabs);
  const first = tab === "overview";
  return (
    <DocView title={name} route={route}>
      <DocHeader
        state={state}
        kind="constraint"
        doc={constraint}
        trail={<SectionCrumb section="constraints" label="Constraints" />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${of}`} href={whyHref(first, "readiness")} />
            <MaturityStat
              maturity={constraint.maturity}
              band={constraint.band}
              subject="constraint"
              count={capabilities.filter((c) => c.stability).length}
              spread={capabilities.map((c) => c.stability)}
              of={of}
              href={whyHref(first, "maturity")}
            />
            <ExposureFigure readiness={readiness} exposure={constraint.exposure} of={of} href={whyHref(first, "exposure")} />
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
            <RelatedGroup label="Applies to" term="problem" items={relatedProblems(problems)} empty={constraint.applies ? undefined : "No problem yet"}>
              {constraint.applies ? (
                <Box component="span" sx={{ fontSize: 13, color: "text.secondary" }}>
                  Every problem in its {constraint.applies}
                </Box>
              ) : null}
            </RelatedGroup>
            <RelatedGroup label="Kept in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Kept by" term="feature" items={relatedFeatures(features)} empty="Nothing yet" />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="constraint" doc={constraint} />
        ) : tab === "overview" ? (
          <>
            <WhySection>
              <ReadinessWhy readiness={readiness} best={best} />
              <MaturityWhy
                capabilities={capabilities}
                note="Each started capability it bears on scores by its level, and counts by its weight, so what's stable counts most."
              />
              <ExposureWhy readiness={readiness} exposure={constraint.exposure} />
            </WhySection>
          </>
        ) : tab === "respects" ? (
          <>
            {rules.length ? (
              <Section title={<Term id="rule">Rules</Term>} count={rules.length} note="The software's promises that keep to it.">
                <RuleTable rules={rules} />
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
            {features.length ? (
              <Section title="By feature" count={features.length} note="How ready each feature is, from its capabilities that keep to it.">
                <Box component="ul" sx={levelsSx}>
                  {features.map((f) => (
                    <li key={f.id}>
                      <Crumb href={docHref("feature", f.id)} icon={NAMES.feature.icon}>
                        {f.name}
                      </Crumb>
                      <ReadinessFor state={state} forRef={`constraint:${constraint.id},feature:${f.id}`} of={`${f.name}'s readiness for “${name}”`} />
                    </li>
                  ))}
                </Box>
              </Section>
            ) : null}
            {capabilities.length ? (
              <Section
                title="What it bears on"
                term="capability"
                count={capabilities.length}
                note="The capabilities following its rules, and those its mechanisms apply to."
              >
                <CapabilityTable state={state} capabilities={capabilities} />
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
        ) : (
          <>
            <StepsList state={state} readiness={readiness} forRef={`constraint:${constraint.id}`} />
            <OpenTab {...go} open={open} nothing="Nothing open: no open decisions or product gaps are written down in what keeps to it." />
          </>
        )}
      </DocBody>
    </DocView>
  );
}
