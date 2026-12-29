// docqet:implements capability:score-risk
import { LEFT_KINDS, gapKind } from "../../components/left/LeftMark";
import { gapUnmet } from "../../components/risk/RiskProfile";
import { initiativesOf } from "../../components/Initiatives";
import { capabilitiesOn } from "../../components/structure";
import { Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocView, docGo } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { DocBody, RelatedGroup, relatedInitiatives, relatedPersonas } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import { type Route } from "../../routes";
import { type DocqetState, type Gap, type Step } from "../../state";
import {
  EVIDENCE_TAB,
  HoldsBackFigure,
  InTheCode,
  LeftHeader,
  READINESS_TAB,
  RISK_TAB,
  ReadinessTab,
  RiskFigure,
  RiskWhy,
  countsOn,
  heldBack,
  personasOn,
  plainTitle,
  relatedOn,
} from "../../components/left/LeftDoc";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* A gap's page, or what shows when it isn't in the projects showing. */
export default function GapPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const gap = state.gaps.find((g) => g.id === id);
  if (!gap) return <Missing kind="gap" id={id} />;
  return <GapView state={state} gap={gap} route={route} />;
}

/*
 * A gap, laid out as every doc page is. First where it sits, under its
 * side's Gaps; its kind, its name and what it says. Beside them, two
 * figures: its risk, and what it holds back, the level that waits on it,
 * the same whoever looks at it. Then its tabs: what it says, its body,
 * which is where any workaround is written, how its risk is worked out,
 * what it holds back and what closing it would add to each readiness it's
 * in, and where the code marks it. Beside them, always in sight, what it's
 * related to: the docs it's on, the personas it threatens,
 * the capabilities it counts on, and the initiatives of what it's on.
 */
function GapView({ state, gap, route }: { state: DocqetState; gap: Gap; route: Route }) {
  const go = docGo(state);
  const kind = gapKind(gap);
  const { risk, affected } = gap;
  const capabilities = risk.on.length ? risk.on : capabilitiesOn(state, gap.on);
  const initiatives = initiativesOf(state, capabilities);
  const unmet = gapUnmet(gap);
  const { held, outcomes } = heldBack(
    capabilities,
    affected,
    gap.unmet.map((u) => ({ capability: u.capability, outcome: u.outcome.id })),
  );
  const closes = (s: Step) => s.gap?.id === gap.id;

  const feedback = useFeedbackTab(state, { kind: "gap", id: gap.id });
  const updates = useUpdatesTab(state, { kind: "gap", id: gap.id });
  const tabs: TabDef[] = [ABOUT_TAB, RISK_TAB, READINESS_TAB, { ...EVIDENCE_TAB, count: gap.places.length || undefined }, ...feedback.tab, ...updates.tab];
  const landing = landingTab(tabs, aboutIsEmpty("gap", gap, go));
  const tab = currentTab(route, tabs, landing);

  return (
    <DocView title={plainTitle(gap.name)} route={route}>
      <DocBody
        here={{ state, kind: "gap", id: gap.id }}
        trail={<Trail state={state} route={route} />}
        header={<LeftHeader kind={kind} term="gap" name="Gap" note={LEFT_KINDS[kind].one} title={gap.name} lede={gap.description} />}
        figures={
          <>
            <RiskFigure risk={risk} />
            <HoldsBackFigure held={held} outcomes={outcomes} />
          </>
        }
        related={
          <>
            <RelatedGroup label="On" items={relatedOn(state, gap.on)} />
            <RelatedGroup through label="Threatens" term="persona" items={relatedPersonas(personasOn(state, gap.on))} />
            <RelatedGroup through label="Counts on" term="capability" items={countsOn(risk, gap.on)} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiatives)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === FEEDBACK_TAB ? feedback.body : null}
        {tab === UPDATES_TAB ? updates.body : null}
        {tab === ABOUT_TAB.id ? <About {...go} kind="gap" doc={gap} /> : null}
        {tab === RISK_TAB.id ? <RiskWhy risk={risk} /> : null}
        {tab === READINESS_TAB.id ? (
          <ReadinessTab
            state={state}
            match={closes}
            affected={affected}
            unmet={unmet}
            mark="gap"
            verb="Closing"
            started={capabilities.some((c) => c.stability)}
          />
        ) : null}
        {tab === EVIDENCE_TAB.id ? <InTheCode state={state} places={gap.places} /> : null}
      </DocBody>
    </DocView>
  );
}
