// docqet:implements capability:readiness
import { LEFT_KINDS, LeftLabel, gapKind } from "../../components/left/LeftMark";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { gapClaims } from "../../components/risk/RiskProfile";
import { initiativesOf } from "../../components/Initiatives";
import { PageHeader } from "../../components/shell/layout";
import { DocView } from "../../components/doc/DocPage";
import { DocBody, RelatedGroup, relatedInitiatives, relatedRules } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import { type Route } from "../../routes";
import { subjectOf, type DocqetState, type Gap } from "../../state";
import { InTheCode, LeftTrail, OutcomeGroup, plainTitle, relatedDecisions, RiskFigures, RiskWhy, scoredOn } from "../../components/left/LeftDoc";

/* A gap's page, or what shows when it isn't in the projects showing. */
export default function GapPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const gap = state.gaps.find((g) => g.id === id);
  if (!gap) return <Missing kind="gap" id={id} />;
  return <GapView state={state} gap={gap} route={route} />;
}

/*
 * A gap, laid out as every doc page is. First the thing itself: where it
 * sits, from Gaps down to what it's on, its kind, what falls short in a few
 * words and in full, and its figures, its risk and whether it breaks a
 * claim. Then, beside what it says, always in sight, what it's related to:
 * the rules and expected outcomes it falls short of, the open decisions it
 * waits on, the capabilities it's scored on and their initiatives. What it
 * says is how its risk is worked out, and where the code marks it.
 */
function GapView({ state, gap, route }: { state: DocqetState; gap: Gap; route: Route }) {
  const kind = gapKind(gap);
  const subject = subjectOf(gap);
  const { risk, affected } = gap;
  const rules = affected.flatMap((a) => (a.kind === "rule" ? [a.rule] : []));
  const capabilities = risk.on.map((o) => o.capability);

  return (
    <DocView title={plainTitle(gap.name)} route={route}>
      <PageHeader
        trail={<LeftTrail state={state} section="gaps" label="Gaps" subject={subject} />}
        kind={<LeftLabel kind={kind}>{LEFT_KINDS[kind].one}</LeftLabel>}
        title={gap.name}
        lede={gap.description ? <InlineMarkdown text={gap.description} /> : undefined}
        stats={<RiskFigures risk={risk} />}
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Doesn't hold to" term="rule" items={relatedRules(rules)} />
            <OutcomeGroup label="Falls short of" affected={affected} empty={rules.length ? undefined : "Nothing named"} />
            <RelatedGroup label="Waits on" term="open-decision" items={relatedDecisions(gap.decisions)} empty="No open decision" />
            <RelatedGroup label="Scored on" term="capability" items={scoredOn(risk, subject)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <RiskWhy risk={risk} claims={gapClaims(affected, risk)} />
        <InTheCode state={state} places={gap.places} />
      </DocBody>
    </DocView>
  );
}
