// docqet:implements capability:view-problems-at-a-glance
import Box from "@mui/material/Box";
import { StabilityStanding } from "./components/Rubric";
import { ConceptChips } from "../../components/Concepts";
import { STABILITY } from "../../components/stability/stability";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { Term } from "../../components/term/Term";
import { DRAFT, levelName } from "../../components/stability/stability";
import { outcomesOf, builtOn, find, nextLevel, projectName, type Capability, type DocqetState } from "../../state";
import { DragFigure, EXPOSURE_TAB, ExposureTab, ReadinessFigure } from "../../components/doc/Standing";
import { DocBody, RelatedGroup, relatedInitiatives, relatedPersonas, relatedProblems, relatedTechnical } from "../../components/doc/Related";
import { type Route } from "../../routes";
import { Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { type DocPageProps } from "../../components/doc/DocPage";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openAcross, openTabs, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { DocView } from "../../components/doc/DocPage";
import { DocHeader } from "../../components/doc/DocPage";
import { ProjectIcon } from "../../components/shell/ProductPicker";
import { LevelName } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { TradeoffsTab } from "../../components/doc/TradeoffsTab";
import { RuleList } from "../../components/doc/RuleList";
import { EvidencePair } from "../../components/doc/EvidencePair";
import { Missing } from "../../components/doc/Missing";
import { docGo, Crumb, levelsSx, tabHref } from "../../components/doc/DocPage";
import { Trail } from "../../components/doc/Trail";

/* A capability's page, or what shows when it isn't in the projects showing. */
export default function CapabilityView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const capability = find(state.capabilities, id);
  if (!capability) return <Missing kind="capability" id={id} />;
  return <CapabilityPage capability={capability} route={route} {...docGo(state)} />;
}

/*
 * A capability, laid out as every doc page is. First the thing itself:
 * where it sits, from its section down through its area and feature, its
 * name, what it does in a sentence, and three cards: how ready it is, its
 * stability, with how many of its level's outcomes it meets, and what drags
 * it most. Then, beside its tabs, always in sight, what it's related to: who
 * it serves, what it solves, the words it uses, what it's built on and the
 * initiatives it's in. Its tabs are what it is, its fields and body; then
 * what's under it: its rules, the constraints it follows and those it keeps
 * to through its rules or what it's built on, where it
 * stands against its level's outcomes in the rubric, its
 * evidence and its tradeoffs, each when it has any, with its level in each
 * project it's in, when it's in several, under Stability; its steps; its
 * gaps and decisions, each when it has any; and last its exposure, each gap
 * and rated decision on it, most first.
 */
export function CapabilityPage({ capability, route, ...go }: DocPageProps & { capability: Capability }) {
  const { state, onConcept } = go;
  const concepts = capability.concepts.flatMap((id) => find(state.concepts, id) ?? []);
  const rules = capability.rules.flatMap((id) => find(state.rules, id) ?? []);
  const personas = capability.personas.flatMap((id) => find(state.personas, id) ?? []);
  const problems = capability.solves.flatMap((id) => find(state.problems, id) ?? []);
  /* The constraints it follows, listed with its rules, and those it keeps to through what it follows or is built on. */
  const constraints = capability.constraints.flatMap((id) => find(state.constraints, id) ?? []);
  const through = state.constraints.filter((c) => c.capabilities.includes(capability.id) && !capability.constraints.includes(c.id));
  const level = capability.stability;
  const next = nextLevel(level);
  const counts = rubricCounts(state, capability);
  const adds = next
    ? (state.rubric?.qualities ?? [])
        .flatMap((q) => q.levels)
        .filter((l) => l.level === next)
        .reduce((n, l) => n + l.outcomes.length, 0)
    : 0;
  const on = builtOn(state, capability);
  const places = capability.evidence.implements.length + capability.evidence.verifies.length;
  const readiness = capability.readiness;
  const open = openAcross(state, [capability], readiness);
  const tradeoffs = capability.tradeoffs.length;
  const notHeld =
    rules.filter((r) => capability.ruleStandings[r.id] === "gap").length + constraints.filter((c) => capability.constraintStandings[c.id] === "gap").length;
  const follows = rules.length + constraints.length + through.length;
  const met = counts ? counts.count - counts.notMet - counts.byChoice - counts.open : 0;

  const tabs: TabDef[] = [
    ABOUT_TAB,
    ...(follows
      ? [{ id: "rules", label: notHeld ? `Rules & Constraints · ${notHeld} not held` : "Rules & Constraints", term: "rule" as const, count: follows }]
      : []),
    ...(state.rubric || capability.levels.length > 1 ? [{ id: "stability", label: "Stability", term: "rubric" as const }] : []),
    ...(places ? [{ id: "built", label: "Evidence", term: "evidence" as const, count: places }] : []),
    ...(tradeoffs ? [{ id: "tradeoffs", label: "Tradeoffs", term: "tradeoff" as const, count: tradeoffs }] : []),
    { id: STEPS_TAB, label: "Steps", term: "step", count: stepCount(readiness) || undefined },
    ...openTabs(open),
    EXPOSURE_TAB,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("capability", capability, go));
  /* Links to the rubric can name it as a section, #rubric, or as older ones did, #expectations or #checklist. */
  const tab = currentTab(
    !route.tab && ["#checklist", "#expectations", "#rubric"].includes(window.location.hash) ? { ...route, tab: "stability" } : route,
    tabs,
    landing,
  );

  return (
    <DocView title={capability.name} route={route}>
      <DocHeader
        state={state}
        kind="capability"
        doc={capability}
        trail={<Trail state={state} route={route} />}
        stats={
          <>
            <ReadinessFigure readiness={readiness} of={`Readiness of ${capability.name}`} href={tabHref(STEPS_TAB)} levels={false} />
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
              href={tabHref("stability")}
            />
            <DragFigure readiness={readiness} exposure={capability.exposure} href={tabHref(EXPOSURE_TAB.id)} own />
          </>
        }
      />
      <DocBody
        here={{ state, kind: "capability", id: capability.id }}
        related={
          <>
            <RelatedGroup through label="Serves" term="persona" items={relatedPersonas(personas)} />
            <RelatedGroup through label="Solves" term="problem" items={relatedProblems(problems)} />
            {concepts.length ? (
              <RelatedGroup label="Words it uses" term="concept">
                <ConceptChips concepts={concepts} onOpen={onConcept} />
              </RelatedGroup>
            ) : null}
            <RelatedGroup label="Built on" term="component" items={relatedTechnical(on)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, capability.initiatives)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind="capability" doc={capability} />
        ) : tab === "rules" ? (
          <>
            {rules.length ? (
              <Section
                title={<Term id="rule">Rules</Term>}
                count={rules.length}
                note="The business rules it follows. Following one claims it holds. Evidence is optional: one with none holds on trust, unless a gap says it isn't held yet. Each one's page has its evidence."
              >
                <RuleList state={state} rules={rules} capability={capability} />
              </Section>
            ) : null}
            {constraints.length ? (
              <Section
                title={<Term id="constraint">Constraints</Term>}
                count={constraints.length}
                note="The rules from outside it follows, which nobody here can change by deciding to. Each holds as a rule does."
              >
                <RuleList state={state} rules={[]} constraints={constraints} capability={capability} />
              </Section>
            ) : null}
            {through.length ? (
              <Section
                title="Kept to through others"
                term="constraint"
                count={through.length}
                note="Constraints it keeps to without following them itself: through a rule it follows that respects one, or what it's built on."
              >
                <RuleList state={state} rules={[]} constraints={through} capability={capability} />
              </Section>
            ) : null}
          </>
        ) : tab === "stability" ? (
          <>
            {state.rubric ? (
              <Section title={<Term id="rubric">{level ? `What ${STABILITY[level].name} expects` : "Stability"}</Term>} id="rubric">
                <StabilityStanding rubric={state.rubric} capability={capability} />
              </Section>
            ) : null}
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
        ) : tab === "built" ? (
          <Section
            title={<Term id="evidence">Evidence</Term>}
            note="Places in the code that name the capability itself, not one of its rules. What it's built on is beside this, under Related."
          >
            <EvidencePair state={state} doc={capability} />
          </Section>
        ) : tab === "tradeoffs" ? (
          <TradeoffsTab
            {...go}
            doc={capability}
            tradeoffs={capability.tradeoffs}
            note="Choices it makes on purpose, each with the benefit and drawback that came with it."
          />
        ) : tab === STEPS_TAB ? (
          <StepsTab state={state} readiness={readiness} forRef={`capability:${capability.id}`} here={capability} />
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : (
          <ExposureTab state={state} readiness={readiness} exposure={capability.exposure} here={capability} own />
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
