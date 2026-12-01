// docqet:implements capability:open-decisions component:decisions-page
import Box from "@mui/material/Box";
import { LEFT_KINDS, LeftLabel } from "../../components/left/LeftMark";
import { InlineMarkdown, plainText } from "../../components/markdown/Markdown";
import { decisionClaims } from "../../components/risk/RiskProfile";
import { capabilitiesOfSubject } from "../../components/structure";
import { initiativesOf } from "../../components/Initiatives";
import { PageHeader, Section, Stat } from "../../components/shell/layout";
import { DocView } from "../../components/doc/DocPage";
import { DocBody, RelatedGroup, relatedInitiatives } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import { type Route } from "../../routes";
import { affectedBy, findDecision, type DocqetState, type HeldDecision } from "../../state";
import { LeftTrail, OutcomeGroup, plainTitle, relatedGaps, relatedTradeoffs, RiskFigures, RiskWhy, scoredOn } from "../../components/left/LeftDoc";

/*
 * An open decision's page, at `?decision=<kind>:<id>#<n>`: decisions have
 * no IDs, so it's the doc it's on and where it is among that doc's, as the
 * server tells them apart; or what shows when it isn't showing.
 */
export default function DecisionPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const held = findDecision(state, id);
  if (!held) return <Missing kind="open decision" id={id} />;
  return <DecisionView state={state} held={held} route={route} />;
}

/*
 * An open decision, laid out as every doc page is. First the thing itself:
 * where it sits, from Decisions down to what it's on, its topic and its
 * question in full under it, or with no topic, its question as the name,
 * and its figures, its risk and whether it breaks a claim, or that it isn't
 * rated. Then, beside what it says, always in sight, what it's related to:
 * the gaps waiting on its answer, the tradeoffs it reopens, the expected
 * outcomes it leaves open, the capabilities it's scored on and their
 * initiatives. What it says is how its risk is worked out, or why it has
 * none.
 */
function DecisionView({ state, held, route }: { state: DocqetState; held: HeldDecision; route: Route }) {
  const { decision: d, on } = held;
  const subject = { type: on.kind, id: on.doc.id };
  const rated = d.risk && d.impact && d.likelihood && d.reach ? d.risk : null;
  const affected = affectedBy(state, d);
  const waiting = affected.flatMap((a) => (a.kind === "gap" ? [a.gap] : []));
  const reopened = affected.flatMap((a) => (a.kind === "tradeoff" ? [a.tradeoff] : []));
  const capabilities = rated?.on.length ? rated.on.map((o) => o.capability) : capabilitiesOfSubject(state, on.kind, on.doc.id);

  return (
    <DocView title={plainTitle(d.topic ?? plainText(d.question))} route={route}>
      <PageHeader
        trail={<LeftTrail state={state} section="decisions" label="Decisions" subject={subject} />}
        kind={<LeftLabel kind="decision">{LEFT_KINDS.decision.one}</LeftLabel>}
        title={d.topic ?? <InlineMarkdown text={d.question} />}
        lede={d.topic ? <InlineMarkdown text={d.question} /> : undefined}
        stats={rated ? <RiskFigures risk={rated} /> : <Stat label="Risk" term="risk" value="Not rated" note="It carries no risk" href="#risk" />}
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Holds up" term="gap" items={relatedGaps(waiting)} empty="No gap waits on it" />
            <RelatedGroup label="Reopens" term="tradeoff" items={relatedTradeoffs(reopened)} />
            <OutcomeGroup label="Leaves open" affected={affected} />
            {rated ? <RelatedGroup label="Scored on" term="capability" items={scoredOn(rated, subject)} /> : null}
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        {rated ? (
          <RiskWhy risk={rated} claims={decisionClaims(affected, rated)} />
        ) : (
          <Section title="Risk" term="risk" id="risk">
            <Box component="p" sx={{ maxWidth: 680, fontSize: 14.5, lineHeight: 1.55, color: "text.secondary" }}>
              Its answer changes nothing anyone relies on, so it carries no risk, and answering it isn&rsquo;t one of the steps that would make anything more
              ready.
            </Box>
          </Section>
        )}
      </DocBody>
    </DocView>
  );
}
