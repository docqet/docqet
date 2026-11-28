// docqet:implements capability:readiness
import { LEFT_KINDS, LeftLabel, gapKind } from "../../components/left/LeftMark";
import { InTheCode, LeftHeader, LeftLink, LeftLinks, OutcomeLink, plainTitle } from "../../components/left/LeftPage";
import { RiskProfile, gapClaims } from "../../components/risk/RiskProfile";
import { docHref, type Route } from "../../routes";
import { View } from "../../components/shell/layout";
import { HeldDecisions } from "../../components/Fields";
import { subjectOf, type DocqetState, type Gap } from "../../state";
import { Missing } from "../../components/doc/Missing";

/*
 * One gap's page. Its name comes first, as the heading, with what it's on
 * above it and what it says in full under it. Then its risk profile, its own
 * section: its risk, how it's worked out, which claims it breaks, and its
 * score on each capability it's on. Then only the links it has: the rules and
 * expected outcomes it falls short of, the open decisions it waits on, and
 * where the code marks it.
 */
export default function GapPage({ state, id }: { state: DocqetState; id: string; route: Route }) {
  const gap = state.gaps.find((g) => g.id === id);
  if (!gap) return <Missing kind="gap" id={id} />;
  return <GapView state={state} gap={gap} />;
}

function GapView({ state, gap }: { state: DocqetState; gap: Gap }) {
  const kind = gapKind(gap);
  const { risk, affected, decisions: waits } = gap;

  return (
    <View title={plainTitle(gap.name)}>
      <LeftHeader
        state={state}
        label={<LeftLabel kind={kind}>{LEFT_KINDS[kind].one}</LeftLabel>}
        subject={subjectOf(gap)}
        capabilities={risk.on.map((o) => o.capability)}
        title={gap.name}
        text={gap.description}
      />

      <RiskProfile risk={risk} claims={gapClaims(affected, risk)} />

      <LeftLinks>
        {affected.map((a) =>
          a.kind === "rule" ? (
            <LeftLink key={a.rule.id} label={<>Doesn&rsquo;t hold to</>}>
              <a href={docHref("rule", a.rule.id)}>{a.rule.name}</a>
            </LeftLink>
          ) : a.kind === "outcome" ? (
            <OutcomeLink key={a.outcome.id} label="Falls short of" outcome={a.outcome} quality={a.quality} />
          ) : null,
        )}

        {waits.length ? (
          <LeftLink label="Waits on">
            <HeldDecisions held={waits} />
          </LeftLink>
        ) : null}

        <InTheCode state={state} places={gap.places} />
      </LeftLinks>
    </View>
  );
}
