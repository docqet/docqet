// docqet:implements capability:overview
import Box from "@mui/material/Box";
import { StabilityRubric } from "./components/Rubric";
import { ConceptChips } from "../../components/Concepts";
import { STABILITY } from "../../components/stability/stability";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { Term } from "../../components/term/Term";
import { NAMES } from "../../components/names";
import { DRAFT, levelName } from "../../components/stability/stability";
import { areaOfFeature, outcomesOf, builtOn, find, nextLevel, projectName, type Capability, type DocqetState } from "../../state";
import { CapabilityWhy } from "./components/Why";
import { ExposureFigure, ReadinessFigure, whyHref } from "../../components/doc/Standing";
import { DocBody, RelatedGroup, relatedInitiatives, relatedPersonas, relatedProblems, relatedTechnical } from "../../components/doc/Related";
import { docHref, type Route } from "../../routes";
import { Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, OpenTab } from "../../components/doc/Open";
import { StepsList, STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { DocView } from "../../components/doc/DocPage";
import { DocHeader } from "../../components/doc/DocPage";
import { AreaCrumb } from "../../components/doc/DocPage";
import { ProjectIcon } from "../../components/shell/ProductPicker";
import { LevelName } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { DecidedTab } from "../../components/doc/DecidedTab";
import { RuleTable } from "../../components/doc/RuleTable";
import { EvidencePair } from "../../components/doc/EvidencePair";
import { Missing } from "../../components/doc/Missing";
import { docGo, Crumb, levelsSx, SectionCrumb, TrailSep } from "../../components/doc/DocPage";

/* A capability's page, or what shows when it isn't in the projects showing. */
export default function CapabilityView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const capability = find(state.capabilities, id);
  if (!capability) return <Missing kind="capability" id={id} />;
  return <CapabilityPage capability={capability} route={route} {...docGo(state)} />;
}

/*
 * A capability, laid out as every doc page is. First the thing itself:
 * where it sits, from its section down through its area and feature, its
 * name, what it does in a sentence, and where it stands, readiness,
 * stability and exposure, each saying in a few words what causes it. Then,
 * beside its tabs, always in sight, what it's related to. Its first tab is
 * what it is, its fields and body, and why it stands where it does; the
 * rest are what's under it: its steps, rules, rubric, evidence and what's
 * been decided.
 */
export function CapabilityPage({ capability, route, ...go }: DocPageProps & { capability: Capability }) {
  const { state, onConcept } = go;
  const concepts = capability.concepts.flatMap((id) => find(state.concepts, id) ?? []);
  const rules = capability.rules.flatMap((id) => find(state.rules, id) ?? []);
  const personas = capability.personas.flatMap((id) => find(state.personas, id) ?? []);
  const problems = capability.solves.flatMap((id) => find(state.problems, id) ?? []);
  const level = capability.stability;
  const next = nextLevel(level);
  const counts = rubricCounts(state, capability);
  const adds = next
    ? (state.rubric?.qualities ?? [])
        .flatMap((q) => q.levels)
        .filter((l) => l.level === next)
        .reduce((n, l) => n + l.outcomes.length, 0)
    : 0;
  const feature = capability.feature ? find(state.features, capability.feature) : undefined;
  const area = areaOfFeature(state, feature);
  const on = builtOn(state, capability);
  const places = capability.evidence.implements.length + capability.evidence.verifies.length;
  const readiness = capability.readiness;
  const open = openAcross([capability], readiness);
  const decided = capability.tradeoffs.length;
  const notHeld = rules.filter((r) => capability.ruleStandings[r.id] === "gap").length;
  /* What would make it more ready: the step that would add most, and nothing asked of a draft. */
  const best = level ? (readiness.steps[0] ?? null) : null;
  const met = counts ? counts.count - counts.notMet - counts.byChoice - counts.open : 0;

  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "overview", label: "Overview" },
    { id: STEPS_TAB, label: "Steps", term: "step" as const, count: stepCount(readiness) || undefined },
    ...(rules.length ? [{ id: "rules", label: notHeld ? `Rules · ${notHeld} not held` : "Rules", term: "rule" as const, count: rules.length }] : []),
    ...(state.rubric ? [{ id: "stability", label: "Stability rubric", term: "rubric" as const }] : []),
    ...(places ? [{ id: "built", label: "Evidence", term: "evidence" as const, count: places }] : []),
    ...(decided ? [{ id: "decided", label: "Decided", count: decided }] : []),
  ];
  /* Links to the rubric can name it as a section, #rubric, or as older ones did, #expectations or #checklist. */
  const tab = currentTab(
    !route.tab && ["#checklist", "#expectations", "#rubric"].includes(window.location.hash) ? { ...route, tab: "stability" } : route,
    tabs,
  );
  const first = tab === "overview";

  return (
    <DocView title={capability.name} route={route}>
      <DocHeader
        state={state}
        kind="capability"
        doc={capability}
        trail={
          <>
            <SectionCrumb section="features" label="Features" />
            <TrailSep />
            {area ? (
              <>
                <AreaCrumb state={state} id={area.id} />
                <TrailSep />
              </>
            ) : null}
            {feature ? (
              <Crumb href={docHref("feature", feature.id)} icon={NAMES.feature.icon}>
                {feature.name}
              </Crumb>
            ) : (
              <span>Not in a feature</span>
            )}
          </>
        }
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${capability.name}`} href={whyHref(first, "readiness")} />
            <Stat
              label="Stability"
              term="stability"
              value={<StabilityMark level={level ?? DRAFT.id} feature={capability.name} size="long" />}
              note={
                counts
                  ? `${met} of ${counts.count} ${levelName(level)} outcomes met${next ? ` · ${STABILITY[next].name} adds ${adds}` : ""}`
                  : "A draft claims nothing yet"
              }
              tone={counts?.notMet ? "warn" : undefined}
              href={whyHref(first, "stability")}
            />
            <ExposureFigure readiness={readiness} exposure={capability.exposure} of={capability.name} href={whyHref(first, "exposure")} own />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Solves" term="problem" items={relatedProblems(problems)} empty="No problem yet" />
            <RelatedGroup label="Serves" term="persona" items={relatedPersonas(personas)} empty="Nobody yet" />
            <RelatedGroup label="Built on" term="component" items={relatedTechnical(on)} empty="Nothing listed" />
            {concepts.length ? (
              <RelatedGroup label="Uses" term="concept">
                <ConceptChips concepts={concepts} onOpen={onConcept} />
              </RelatedGroup>
            ) : null}
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, capability.initiatives)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="capability" doc={capability} />
        ) : tab === "overview" ? (
          <>
            <CapabilityWhy
              state={state}
              capability={capability}
              best={best}
              rubric={counts ? { met, count: counts.count, notMet: counts.notMet } : null}
              adds={adds}
            />
            {capability.levels.length > 1 ? (
              <Section title="Its level in each project">
                <Box component="ul" sx={levelsSx}>
                  {capability.levels.map((l) => (
                    <li key={l.project}>
                      <Crumb icon={<ProjectIcon size={14} />}>{projectName(state, l.project)}</Crumb>
                      <LevelName level={l.level} name={capability.name} named />
                    </li>
                  ))}
                </Box>
              </Section>
            ) : null}
          </>
        ) : tab === STEPS_TAB ? (
          <>
            <StepsList state={state} readiness={readiness} forRef={`capability:${capability.id}`} here={capability} />
            <OpenTab {...go} open={open} here={capability} />
          </>
        ) : tab === "rules" ? (
          <Section
            title={<Term id="rule">Rules</Term>}
            count={rules.length}
            note="Following a rule claims it holds. Evidence is optional: a rule with none holds on trust, unless a gap says it isn't held yet. Each rule's page has its evidence."
          >
            <RuleTable rules={rules} capability={capability} />
          </Section>
        ) : tab === "stability" && state.rubric ? (
          <Section title={<Term id="rubric">Stability rubric</Term>} id="rubric">
            <StabilityRubric key={capability.id} rubric={state.rubric} capability={capability} />
          </Section>
        ) : tab === "built" ? (
          <Section
            title={<Term id="evidence">Evidence</Term>}
            count={places || undefined}
            note="Places in the code that name the capability itself, not one of its rules. What it's built on is beside this, under Related."
          >
            <EvidencePair state={state} doc={capability} />
          </Section>
        ) : (
          <DecidedTab
            {...go}
            doc={capability}
            tradeoffs={capability.tradeoffs}
            tradeoffNote="Limits it has by choice, each with the benefit and drawback that came with it."
          />
        )}
      </DocBody>
    </DocView>
  );
}

/*
 * How many outcomes a capability's level expects, how many of those a gap
 * says aren't met, how many a tradeoff says aren't met by choice, how many an
 * open decision leaves open, and how many
 * a mechanism or component it's built on says it meets; or null with no
 * rubric, or for a draft, which claims none. An outcome nothing names counts
 * as met on its level's word.
 */
export function rubricCounts(state: DocqetState, capability: Capability) {
  if (!state.rubric || capability.stability === null) return null;
  const standings = state.rubric.qualities
    .flatMap(outcomesOf)
    .map((o) => capability.outcomes[o.id]?.standing ?? "not-expected")
    .filter((s) => s !== "not-expected");
  const n = (standing: string) => standings.filter((s) => s === standing).length;
  return { count: standings.length, notMet: n("gap"), byChoice: n("tradeoff"), open: n("open"), evidence: n("evidence") };
}
