// docqet:implements capability:open-decisions component:decisions-page
import Box from "@mui/material/Box";
import { InlineMarkdown, plainText } from "../../components/markdown/Markdown";
import { decisionClaims } from "../../components/risk/RiskProfile";
import { capabilitiesOfSubject } from "../../components/structure";
import { initiativesOf } from "../../components/Initiatives";
import { STEPS_TAB, gainText } from "../../components/steps/Steps";
import { Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocView, lineSx, tabHref } from "../../components/doc/DocPage";
import { ABOUT_TAB, landingTab } from "../../components/doc/About";
import { DocBody, RelatedGroup, relatedInitiatives } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import { docHref, type Route } from "../../routes";
import { affectedBy, byRisk, findDecision, riskScore, type DocqetState, type Gap, type HeldDecision, type Step } from "../../state";
import {
  LeftAbout,
  LeftHeader,
  LeftTrail,
  OutcomeGroup,
  RISK_TAB,
  RiskFigure,
  RiskWhy,
  plainTitle,
  relatedGaps,
  relatedTradeoffs,
  scoredOn,
  stepFor,
} from "../../components/left/LeftDoc";

/*
 * An open decision's page, at `?decision=<kind>:<id>#<key>`, its ID; or what
 * shows when it isn't showing.
 */
export default function DecisionPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const held = findDecision(state, id);
  if (!held) return <Missing kind="open decision" id={id} />;
  return <DecisionView state={state} held={held} route={route} />;
}

/*
 * An open decision, laid out as every doc page is. First where it sits, from
 * Decisions down to what it's on, its kind, its topic as its name, or with
 * no topic its question, and three figures: its risk, or that it isn't
 * rated, the gaps it holds up and the worst of them, and the readiness
 * answering it would add. Then its tabs: its question, and how its risk is
 * worked out, or why it has none. Decisions can't be marked in code, so
 * there's no tab for that. Beside them, always in sight, what it's related
 * to: the gaps waiting on its answer, the tradeoffs it reopens, the expected
 * outcomes it leaves open, the capabilities it's scored on and their
 * initiatives.
 */
function DecisionView({ state, held, route }: { state: DocqetState; held: HeldDecision; route: Route }) {
  const { decision: d, on } = held;
  const subject = { type: on.kind, id: on.doc.id };
  const rated = d.risk && d.impact && d.likelihood && d.reach ? d.risk : null;
  const affected = affectedBy(state, d);
  const waiting = affected.flatMap((a) => (a.kind === "gap" ? [a.gap] : [])).sort((a, b) => byRisk(a.risk, b.risk));
  const reopened = affected.flatMap((a) => (a.kind === "tradeoff" ? [a.tradeoff] : []));
  const capabilities = rated?.on.length ? rated.on.map((o) => o.capability) : capabilitiesOfSubject(state, on.kind, on.doc.id);
  const gain = stepFor(capabilities, (s) => isThis(s, held));

  const tabs: TabDef[] = [ABOUT_TAB, RISK_TAB];
  const landing = landingTab(tabs, true);
  const tab = currentTab(route, tabs, landing);

  return (
    <DocView title={plainTitle(d.topic ?? plainText(d.question))} route={route}>
      <LeftHeader
        trail={<LeftTrail state={state} section="decisions" many="decisions" subject={subject} />}
        kind="decision"
        term="open-decision"
        name="Open decision"
        title={d.topic ?? <InlineMarkdown text={d.question} />}
        lede={d.topic ? d.question : null}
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
        related={
          <>
            <RelatedGroup label="Holds up" term="gap" items={relatedGaps(waiting)} />
            <RelatedGroup label="Reopens" term="tradeoff" items={relatedTradeoffs(reopened)} />
            <OutcomeGroup label="Leaves open" affected={affected} />
            {rated ? <RelatedGroup label="Scored on" term="capability" items={scoredOn(rated, subject)} /> : null}
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? <LeftAbout /> : null}
        {tab === RISK_TAB.id ? (
          rated ? (
            <RiskWhy risk={rated} claims={decisionClaims(affected, rated)} />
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

/* Whether a step answers this decision: the same doc, and the same question on it. */
const isThis = (s: Step, held: HeldDecision) =>
  !!s.decision && s.decision.on.kind === held.on.kind && s.decision.on.doc.id === held.on.doc.id && s.decision.decision.question === held.decision.question;
