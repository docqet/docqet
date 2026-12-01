// docqet:implements capability:readiness
import { LEFT_KINDS, gapKind } from "../../components/left/LeftMark";
import { plainText } from "../../components/markdown/Markdown";
import { gapClaims } from "../../components/risk/RiskProfile";
import { initiativesOf } from "../../components/Initiatives";
import { capabilitiesOfSubject } from "../../components/structure";
import { STABILITY, STABILITY_LEVEL_IDS } from "../../components/stability/stability";
import { STEPS_TAB, gainText } from "../../components/steps/Steps";
import { decisionHref } from "../../components/Fields";
import { Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocView } from "../../components/doc/DocPage";
import { ABOUT_TAB, landingTab } from "../../components/doc/About";
import { DocBody, RelatedGroup, relatedConstraints, relatedInitiatives, relatedPersonas, relatedRules } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import { docHref, type Route } from "../../routes";
import { appliesAt, find, subjectOf, type Capability, type CapabilityLevel, type DocqetState, type Gap, type HeldDecision, type Level } from "../../state";
import {
  CODE_TAB,
  InTheCode,
  LeftAbout,
  LeftHeader,
  LeftTrail,
  OutcomeGroup,
  RISK_TAB,
  RiskFigure,
  RiskWhy,
  constraintsOn,
  personasOn,
  plainTitle,
  relatedDecisions,
  scoredOn,
  stepFor,
} from "../../components/left/LeftDoc";

/* A gap's page, or what shows when it isn't in the projects showing. */
export default function GapPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const gap = state.gaps.find((g) => g.id === id);
  if (!gap) return <Missing kind="gap" id={id} />;
  return <GapView state={state} gap={gap} route={route} />;
}

/*
 * A gap, laid out as every doc page is. First where it sits, from Gaps down
 * to what it's on, its kind, its name and three figures: its risk, what
 * closing it would move, such as a level it holds back and the readiness it
 * would add, and whether anything plans for it. Then its tabs: what it says,
 * which is where any workaround is written, how its risk is worked out, and
 * where the code marks it. Beside them, always in sight, what it's related
 * to: the constraints and personas it threatens, the capabilities it's
 * scored on, the rules and expected outcomes it falls short of, the
 * initiatives of what it's on and the open decisions it waits on.
 */
function GapView({ state, gap, route }: { state: DocqetState; gap: Gap; route: Route }) {
  const kind = gapKind(gap);
  const subject = subjectOf(gap);
  const { risk, affected } = gap;
  const rules = affected.flatMap((a) => (a.kind === "rule" ? [a.rule] : []));
  const capabilities = risk.on.length ? risk.on.map((o) => o.capability) : capabilitiesOfSubject(state, subject.type, subject.id);
  const initiatives = initiativesOf(state, capabilities);

  const tabs: TabDef[] = [ABOUT_TAB, RISK_TAB, { ...CODE_TAB, count: gap.places.length || undefined }];
  const landing = landingTab(tabs, true);
  const tab = currentTab(route, tabs, landing);

  return (
    <DocView title={plainTitle(gap.name)} route={route}>
      <LeftHeader
        trail={<LeftTrail state={state} section="gaps" many="gaps" subject={subject} />}
        kind={kind}
        term="gap"
        name="Gap"
        note={LEFT_KINDS[kind].one}
        title={gap.name}
        lede={gap.description}
        stats={
          <>
            <RiskFigure risk={risk} />
            <MovesFigure gap={gap} capabilities={capabilities} />
            <PlannedFigure state={state} decisions={gap.decisions} initiatives={initiatives} />
          </>
        }
      />
      <DocBody
        related={
          <>
            <RelatedGroup label="Threatens" items={[...relatedConstraints(constraintsOn(state, subject)), ...relatedPersonas(personasOn(state, subject))]} />
            <RelatedGroup label="Scored on" term="capability" items={scoredOn(risk, subject)} />
            <RelatedGroup label="Doesn't hold to" term="rule" items={relatedRules(rules)} />
            <OutcomeGroup label="Falls short of" affected={affected} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiatives)} />
            <RelatedGroup label="Waits on" term="open-decision" items={relatedDecisions(gap.decisions)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? <LeftAbout /> : null}
        {tab === RISK_TAB.id ? <RiskWhy risk={risk} claims={gapClaims(affected, risk)} /> : null}
        {tab === CODE_TAB.id ? <InTheCode state={state} places={gap.places} /> : null}
      </DocBody>
    </DocView>
  );
}

/* A level's place, a draft before them all. */
const rank = (level: CapabilityLevel) => (level ? STABILITY_LEVEL_IDS.indexOf(level) : -1);

/*
 * What closing it would move, as a figure. Where it falls short of an
 * expected outcome, the level that holds back: one a capability it's on
 * already claims, so that level expects it now, or else the level it blocks
 * a capability from reaching. Under that, the readiness closing it adds, from
 * the step in that capability's readiness that closes it. It links to that
 * capability's steps.
 */
function MovesFigure({ gap, capabilities }: { gap: Gap; capabilities: Capability[] }) {
  const outcomes = gap.affected.flatMap((a) => (a.kind === "outcome" ? [a.outcome] : []));
  const held = capabilities
    .flatMap((capability) =>
      outcomes.flatMap((outcome): { capability: Capability; level: Level; owed: boolean }[] => {
        if (appliesAt(outcome, capability.stability)) return [{ capability, level: capability.stability!, owed: true }];
        return rank(outcome.level) > rank(capability.stability) ? [{ capability, level: outcome.level, owed: false }] : [];
      }),
    )
    .sort((a, b) => Number(b.owed) - Number(a.owed) || rank(a.level) - rank(b.level));
  const first = held[0];
  const more = first ? new Set(held.filter((h) => h.owed === first.owed && h.level === first.level).map((h) => h.capability.id)).size - 1 : 0;
  const gain = stepFor(capabilities, (s) => s.gap?.id === gap.id);
  const at = gain?.capability ?? first?.capability;
  const gained = gain ? `Closing it adds ${gainText(gain.step.gain)} to ${gain.capability.name}’s readiness` : null;
  const noGain = capabilities.some((c) => c.stability) ? "Closing it adds no readiness" : "Nothing it's on is started, so closing it adds no readiness yet";

  const value = first ? (
    <span className="stat-name">
      {first.owed
        ? `${STABILITY[first.level].name} expects it of ${first.capability.name}`
        : `Blocks ${STABILITY[first.level].name} for ${first.capability.name}`}
      {more > 0 ? ` and ${more} more` : ""}
    </span>
  ) : gain ? (
    `${gainText(gain.step.gain)} readiness`
  ) : (
    "Nothing written down"
  );
  const note = first ? (gained ?? noGain) : gain ? `For ${gain.capability.name}` : `It holds back no level. ${noGain}.`;
  return (
    <Stat
      label="What closing it moves"
      term="step"
      value={value}
      note={note}
      tone={first?.owed ? "warn" : undefined}
      href={at ? docHref("capability", at.id, STEPS_TAB) : undefined}
    />
  );
}

/* An open decision by its topic, or with none, its question. */
const decisionName = (h: HeldDecision) => h.decision.topic ?? plainText(h.decision.question);

/*
 * Whether anything plans for it, as a figure: the initiatives of what it's
 * on, or that nothing's planned, and under that the open decisions it waits
 * on. It links to the first initiative, or else to what it waits on.
 */
function PlannedFigure({ state, decisions, initiatives }: { state: DocqetState; decisions: HeldDecision[]; initiatives: string[] }) {
  const named = initiatives.flatMap((id) => find(state.initiatives, id) ?? []);
  const waits = decisions.length
    ? `Waits on ${decisions.length === 1 ? decisionName(decisions[0]) : `${decisions.length} open decisions`}`
    : "Waits on no open decision";
  return (
    <Stat
      label="Planned?"
      term="initiative"
      value={named.length ? <span className="stat-name">In {named.map((i) => i.name).join(", ")}</span> : "Nothing planned"}
      note={waits}
      href={named.length ? docHref("initiative", named[0].id) : decisions.length ? decisionHref(decisions[0]) : undefined}
    />
  );
}
