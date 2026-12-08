// docqet:implements capability:view-decisions component:decisions-page
import Box from "@mui/material/Box";
import { plainText } from "../../components/markdown/Markdown";
import { decisionClaims } from "../../components/risk/RiskProfile";
import { initiativesOf } from "../../components/Initiatives";
import { capabilitiesOn } from "../../components/structure";
import { STEPS_TAB, gainText } from "../../components/steps/Steps";
import { Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocView, docGo, lineSx, tabHref } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { DocBody, RelatedGroup, problemsOfCapabilities, relatedInitiatives, relatedProblems } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import { docHref, type Route } from "../../routes";
import { affectedBy, byRisk, find, riskScore, type Decision, type DocqetState, type Gap } from "../../state";
import {
  LeftHeader,
  OutcomeGroup,
  RISK_TAB,
  RiskFigure,
  RiskWhy,
  plainTitle,
  relatedGaps,
  relatedOn,
  relatedTradeoffs,
  scoredOn,
  stepFor,
} from "../../components/left/LeftDoc";
import { Trail } from "../../components/doc/Trail";

/* An open decision's page, at `?decision=<id>`, or what shows when it isn't showing. */
export default function DecisionPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const decision = find(state.decisions, id);
  if (!decision) return <Missing kind="open decision" id={id} />;
  return <DecisionView state={state} decision={decision} route={route} />;
}

/*
 * An open decision, laid out as every doc page is. First where it sits,
 * under its side's Decisions, its kind, its name, its question, and three
 * figures: its risk, or that it isn't rated, the gaps it holds up and the
 * worst of them, and the readiness answering it would add. Then its tabs:
 * what more it says, its body, and how its risk is worked out, or why it has
 * none. Decisions can't be marked in code, so there's no tab for that.
 * Beside them, always in sight, what it's related to: the docs it's on, the
 * problems behind them, those the capabilities it bears on solve, the
 * gaps waiting on its answer, the tradeoffs it reopens, the expected
 * outcomes it leaves open, the capabilities it's scored on and their
 * initiatives.
 */
function DecisionView({ state, decision: d, route }: { state: DocqetState; decision: Decision; route: Route }) {
  const go = docGo(state);
  const rated = d.risk && d.impact && d.likelihood && d.reach ? d.risk : null;
  const affected = affectedBy(state, d);
  const claims = rated ? decisionClaims(affected, rated) : [];
  const waiting = affected.flatMap((a) => (a.kind === "gap" ? [a.gap] : [])).sort((a, b) => byRisk(a.risk, b.risk));
  const reopened = affected.flatMap((a) => (a.kind === "tradeoff" ? [a.tradeoff] : []));
  const capabilities = rated?.on.length ? rated.on.map((o) => o.capability) : capabilitiesOn(state, d.on);
  const gain = stepFor(capabilities, (s) => s.decision?.id === d.id);
  /* The problems behind what it's on: those the capabilities it bears on solve, less any it's on itself, which are under On. */
  const problems = problemsOfCapabilities(state, capabilitiesOn(state, d.on)).filter((p) => !d.on.includes(`problem:${p.id}`));

  const tabs: TabDef[] = [ABOUT_TAB, RISK_TAB];
  const landing = landingTab(tabs, aboutIsEmpty("decision", d, go));
  const tab = currentTab(route, tabs, landing);

  return (
    <DocView title={plainTitle(plainText(d.name))} route={route}>
      <LeftHeader
        trail={<Trail state={state} route={route} />}
        kind="decision"
        term="open-decision"
        name="Open decision"
        title={d.name}
        lede={d.question}
        stats={
          <>
            {rated ? (
              <RiskFigure risk={rated} />
            ) : (
              <Stat
                label="Risk"
                term="risk"
                value="Not rated"
                note={waiting.length ? `Holds up ${gapWithScore(waiting[0])}` : "Nobody has said its answer could change what people rely on"}
                href={tabHref(RISK_TAB.id)}
              />
            )}
            <Stat
              label="Holds up"
              term="gap"
              value={waiting.length ? `${waiting.length} ${waiting.length === 1 ? "gap" : "gaps"}` : "No gaps"}
              note={waiting.length ? `Worst: ${gapWithScore(waiting[0])}` : "No gap waits on its answer"}
              href={waiting.length ? docHref("gap", waiting[0].id) : undefined}
            />
            <Stat
              label="Gain if answered"
              term="step"
              value={gain ? `${gainText(gain.step.gain)} readiness` : <span className="stat-name">No readiness gain written down</span>}
              note={gain ? `For ${gain.capability.name}` : rated ? undefined : "Only rated decisions count toward readiness"}
              href={gain ? docHref("capability", gain.capability.id, STEPS_TAB) : undefined}
            />
          </>
        }
      />
      <DocBody
        here={{ state, kind: "decision", id: d.id }}
        related={
          <>
            <RelatedGroup label="On" items={relatedOn(state, d.on)} />
            <RelatedGroup through label="Problems" term="problem" items={relatedProblems(problems)} />
            <RelatedGroup label="Holds up" term="gap" items={relatedGaps(waiting)} />
            <RelatedGroup label="Reopens" term="tradeoff" items={relatedTradeoffs(reopened)} />
            <OutcomeGroup label="Leaves open" affected={affected} claims={claims} />
            {rated ? <RelatedGroup through label="Scored on" term="capability" items={scoredOn(rated, d.on)} /> : null}
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? <About {...go} kind="decision" doc={d} /> : null}
        {tab === RISK_TAB.id ? (
          rated ? (
            <RiskWhy risk={rated} claims={claims} />
          ) : (
            <Section title="How its risk is worked out" term="risk">
              <Box component="p" sx={lineSx}>
                {waiting.length ? (
                  <>
                    It isn&rsquo;t rated, so it doesn&rsquo;t count in exposure itself, and answering it isn&rsquo;t one of the steps that would make anything
                    more ready. It holds up {waiting.length === 1 ? "a gap" : `${waiting.length} gaps`}, the riskiest {gapWithScore(waiting[0])}, and{" "}
                    {waiting.length === 1 ? "that can't close" : "they can't close"} until it&rsquo;s answered.
                  </>
                ) : (
                  <>
                    It isn&rsquo;t rated: nobody has said its answer could change what people rely on. So it doesn&rsquo;t count in exposure, and answering it
                    isn&rsquo;t one of the steps that would make anything more ready.
                  </>
                )}
              </Box>
            </Section>
          )
        ) : null}
      </DocBody>
    </DocView>
  );
}

/* A gap by name, with its risk, as "No sign-in (24)". */
const gapWithScore = (gap: Gap) => `${plainText(gap.name)} (${riskScore(gap.risk.score)})`;
