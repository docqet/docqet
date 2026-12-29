// docqet:implements capability:view-decisions component:decisions-page
import Box from "@mui/material/Box";
import { plainText } from "../../components/markdown/Markdown";
import { unmetOutcomes } from "../../components/risk/RiskProfile";
import { initiativesOf } from "../../components/Initiatives";
import { capabilitiesOn } from "../../components/structure";
import { Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocView, docGo, lineSx, tabHref } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { DocBody, RelatedGroup, problemsOfCapabilities, relatedInitiatives, relatedProblems } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import { type Route } from "../../routes";
import { affectedBy, find, type Decision, type DocqetState, type Step } from "../../state";
import {
  HoldsBackFigure,
  LeftHeader,
  READINESS_TAB,
  RISK_TAB,
  ReadinessTab,
  RiskFigure,
  RiskWhy,
  countsOn,
  heldBack,
  plainTitle,
  relatedOn,
} from "../../components/left/LeftDoc";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* An open decision's page, at `?decision=<id>`, or what shows when it isn't showing. */
export default function DecisionPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const decision = find(state.decisions, id);
  if (!decision) return <Missing kind="open decision" id={id} />;
  return <DecisionView state={state} decision={decision} route={route} />;
}

/*
 * An open decision, laid out as every doc page is. First where it sits,
 * under its side's Decisions; its kind, its name and its question. Beside
 * them, two figures: its risk, or that it isn't rated, and what it holds
 * back, the level that waits on it, the same whoever looks at it. Then its
 * tabs: what more it says, its body; how its risk is worked out, or why it
 * has none; and what it holds back and what answering it would add to each
 * readiness it's in. Decisions can't be marked in code, so there's no tab
 * for that. Beside them, always in sight, what it's related to: the docs
 * it's on, the problems behind them, those the capabilities it bears on
 * solve, the capabilities it counts on and their initiatives.
 */
function DecisionView({ state, decision: d, route }: { state: DocqetState; decision: Decision; route: Route }) {
  const go = docGo(state);
  const rated = d.risk && d.impact && d.likelihood && d.reach ? d.risk : null;
  const affected = affectedBy(state, d);
  const capabilities = rated?.on.length ? rated.on : capabilitiesOn(state, d.on);
  const unmet = unmetOutcomes(affected, capabilities);
  const { held, outcomes } = heldBack(
    capabilities,
    affected,
    unmet.flatMap((u) => u.by.map((capability) => ({ capability, outcome: u.outcome.id }))),
  );
  const answers = (s: Step) => s.decision?.id === d.id;
  /* The problems behind what it's on: those the capabilities it bears on solve, less any it's on itself, which are under On. */
  const problems = problemsOfCapabilities(state, capabilitiesOn(state, d.on)).filter((p) => !d.on.includes(`problem:${p.id}`));

  const feedback = useFeedbackTab(state, { kind: "decision", id: d.id });
  const updates = useUpdatesTab(state, { kind: "decision", id: d.id });
  const tabs: TabDef[] = [ABOUT_TAB, RISK_TAB, READINESS_TAB, ...feedback.tab, ...updates.tab];
  const landing = landingTab(tabs, aboutIsEmpty("decision", d, go));
  const tab = currentTab(route, tabs, landing);

  return (
    <DocView title={plainTitle(plainText(d.name))} route={route}>
      <DocBody
        here={{ state, kind: "decision", id: d.id }}
        trail={<Trail state={state} route={route} />}
        header={<LeftHeader kind="decision" term="decision" name="Open decision" title={d.name} lede={d.question} />}
        figures={
          <>
            {rated ? (
              <RiskFigure risk={rated} />
            ) : (
              <Stat label="Risk" term="risk" value="Not rated" note="Nobody has said its answer could change what people rely on" href={tabHref(RISK_TAB.id)} />
            )}
            <HoldsBackFigure held={held} outcomes={outcomes} />
          </>
        }
        related={
          <>
            <RelatedGroup label="On" items={relatedOn(state, d.on)} />
            <RelatedGroup through label="Problems" term="problem" items={relatedProblems(problems)} />
            {rated ? <RelatedGroup through label="Counts on" term="capability" items={countsOn(rated, d.on)} /> : null}
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === FEEDBACK_TAB ? feedback.body : null}
        {tab === UPDATES_TAB ? updates.body : null}
        {tab === ABOUT_TAB.id ? <About {...go} kind="decision" doc={d} /> : null}
        {tab === RISK_TAB.id ? (
          rated ? (
            <RiskWhy risk={rated} />
          ) : (
            <Section title="How its risk is worked out" term="risk">
              <Box component="p" sx={lineSx}>
                It isn&rsquo;t rated: nobody has said its answer could change what people rely on. So it doesn&rsquo;t count in exposure, and answering it
                raises readiness only by the outcomes it leaves unmet.
              </Box>
            </Section>
          )
        ) : null}
        {tab === READINESS_TAB.id ? (
          <ReadinessTab
            state={state}
            match={answers}
            affected={affected}
            unmet={unmet}
            mark="open"
            verb="Answering"
            started={capabilities.some((c) => c.stability)}
          />
        ) : null}
      </DocBody>
    </DocView>
  );
}
