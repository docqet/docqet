// docqet:implements capability:constraints
import Box from "@mui/material/Box";
import { Excerpt } from "../../components/markdown/Markdown";
import { Term } from "../../components/term/Term";
import { plural } from "../../components/names";
import { TechnicalRows } from "../../components/Technical";
import { byFeature, capabilitiesById, find, gapsById, tradeoffsById, type Constraint, type DocqetState, type Evidence } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { cardSx, DocHeader, DocView, SectionCrumb, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { openAcross, StepsTab } from "../../components/doc/Open";
import { STEPS_TAB, stepCount } from "../../components/steps/Steps";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { RuleTable } from "../../components/doc/RuleTable";
import { FollowedEvidence, Followers } from "../../components/doc/Followers";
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
 * A constraint, a rule that comes from outside, laid out as every doc page
 * is: under Constraints, its name and the start of its body; whether it's
 * kept, by the capabilities that follow it and whatever respects it, and
 * whether that holds and has evidence; how ready what it bears on is; and
 * the biggest risk to that. Beside its tabs, always in sight, the problems
 * subject to it, the areas and features it's kept in, the initiatives
 * they're in, the tradeoffs made by what keeps to it, and the gaps in what
 * keeps to it, riskiest first. Its tabs: what it is, where it comes from
 * and why, as a rule's page says its why; the capabilities that follow it,
 * each with its standing, as a rule's page lists them; the rules,
 * mechanisms and components that respect it, with the capabilities they
 * bring it to bear on; its evidence; its steps, with what's open that no
 * step covers (only what someone using it would notice); and why it
 * stands where it does. Everything on it counts every capability it bears
 * on: those that follow it, follow a rule respecting it, or are built on a
 * mechanism or component respecting it. One nothing keeps to says so.
 */
export function ConstraintPage({ constraint, route, ...go }: DocPageProps & { constraint: Constraint }) {
  const { state } = go;
  const followers = capabilitiesById(state, constraint.followers);
  const rules = constraint.rules.flatMap((id) => find(state.rules, id) ?? []);
  const mechanisms = constraint.mechanisms.flatMap((id) => find(state.mechanisms, id) ?? []);
  const components = constraint.respectedBy
    .filter((ref) => ref.startsWith("component:"))
    .flatMap((ref) => find(state.components, ref.slice("component:".length)) ?? []);
  const problems = constraint.problems.flatMap((id) => find(state.problems, id) ?? []);
  const capabilities = capabilitiesById(state, constraint.capabilities);
  /* What it bears on through what respects it, rather than by following it. */
  const through = capabilities.filter((c) => !constraint.followers.includes(c.id));
  const features = byFeature(state, constraint.capabilities).flatMap((g) => g.feature ?? []);
  const areas = areasOfFeatures(state, features);
  const readiness = constraint.readiness;
  const open = openAcross(state, capabilities, readiness, constraint, false);
  const best = readiness.steps[0] ?? null;
  const name = constraint.name;
  const of = `what keeps to “${name}”`;
  const notHeld = followers.filter((c) => constraint.standings[c.id] === "gap");
  const places = placesOf(constraint.evidence);
  /* What respects it, each with its evidence, and what that, and what follows it, has made and left open. */
  const respecters = [...rules, ...mechanisms, ...components];
  const kept = followers.length + respecters.length;
  const evidenced = followers.filter((c) => constraint.standings[c.id] === "evidence").length + respecters.filter((k) => placesOf(k.evidence)).length;
  const built = [...followers, ...mechanisms, ...components];
  const tradeoffs = once(built.flatMap((d) => tradeoffsById(state, d.tradeoffs)));
  const threats = once([...gapsById(state, constraint.gaps), ...[...rules, ...built].flatMap((d) => gapsById(state, d.gaps))]).sort(
    (a, b) => b.risk.score - a.risk.score,
  );
  const keptBy = [
    plural(followers.length, "capability", "capabilities"),
    plural(rules.length, "rule", "rules"),
    plural(mechanisms.length, "mechanism", "mechanisms"),
    plural(components.length, "component", "components"),
  ].filter((p) => !p.startsWith("0 "));
  const written = constraint.from.filter((f) => f.body.trim());
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "followers", label: notHeld.length ? `Followed by · ${notHeld.length} not held` : "Followed by", term: "capability", count: followers.length },
    { id: "respects", label: "Respected by", term: "rule", count: respecters.length },
    { id: "evidence", label: "Evidence", term: "evidence", count: places },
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
        lede={written.length === 1 ? <Excerpt text={written[0].body} lines={3} /> : undefined}
        stats={
          <>
            <Stat
              label="Kept?"
              value={keptBy.length ? keptBy.length > 1 ? <span className="stat-name">{keptBy.join(", ")}</span> : keptBy[0] : "Nothing yet"}
              note={
                !kept
                  ? "Nothing says it keeps to it"
                  : notHeld.length
                    ? `Not held yet: a gap says so in ${plural(notHeld.length, "capability", "capabilities")}`
                    : !evidenced
                      ? "No evidence yet"
                      : evidenced === kept
                        ? kept === 1
                          ? "With evidence"
                          : "All with evidence"
                        : `${evidenced} of ${kept} with evidence`
              }
              tone={kept && !notHeld.length ? undefined : "warn"}
              href={tabHref(followers.length || !respecters.length ? "followers" : "respects")}
            />
            <ReadinessFigure readiness={readiness} of={`Readiness of ${of}`} href={whyHref(onWhy, "readiness")} />
            <DragFigure readiness={readiness} exposure={constraint.exposure} whyHref={whyHref(onWhy, "exposure")} label="Biggest risk to it" />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Subject to it" term="problem" items={relatedProblems(problems)} />
            <RelatedGroup label="Kept in" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Kept by" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
            <RelatedGroup label="Tradeoffs that keep it" term="tradeoff" items={relatedTradeoffs(tradeoffs)} />
            <RelatedGroup label="Gaps that threaten it" term="gap" items={relatedGaps(threats)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="constraint" doc={constraint} />
        ) : tab === "followers" ? (
          <Followers
            state={state}
            followed={constraint}
            capabilities={constraint.followers}
            empty={
              respecters.length
                ? "No capability showing follows it itself. What respects it keeps to it."
                : "No capability showing follows it, and nothing respects it yet: nothing says the software keeps to it."
            }
          />
        ) : tab === "respects" ? (
          <>
            {rules.length ? (
              <Section title={<Term id="rule">Rules</Term>} count={rules.length} note="The business's own promises that keep to it.">
                <RuleTable rules={rules} evidenceFirst />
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
            {respecters.length && through.length ? (
              <Section
                title="What they bring it to"
                term="capability"
                count={through.length}
                note="The capabilities that keep to it through these, following a rule that respects it or built on what does, without following it themselves, least ready first."
              >
                <CapabilityTable state={state} capabilities={through} features />
              </Section>
            ) : null}
            {!respecters.length ? <Empty>Nothing respects it yet: no rule, mechanism or component says it keeps to it.</Empty> : null}
          </>
        ) : tab === "evidence" ? (
          <FollowedEvidence state={state} followed={constraint} kind="constraint" />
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
              note="Each started capability it bears on, following it, following a rule that respects it, or built on what does, scores by its level, and counts by its weight, so what's stable counts most."
            />
            <ExposureWhy readiness={readiness} exposure={constraint.exposure} />
          </WhySection>
        )}
      </DocBody>
    </DocView>
  );
}
