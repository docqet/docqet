// docqet:implements capability:view-tradeoffs component:tradeoffs-page
import Box from "@mui/material/Box";
import { TradeoffSides } from "../../components/TradeoffSides";
import { tradeoffKind } from "../../components/Tradeoffs";
import { initiativesOf } from "../../components/Initiatives";
import { capabilitiesOn } from "../../components/structure";
import { Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocView, docGo } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { DocBody, RelatedGroup, relatedInitiatives } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import type { Route } from "../../routes";
import type { DocqetState, Tradeoff } from "../../state";
import { EVIDENCE_TAB, InTheCode, LeftHeader, OutcomeGroup, plainTitle, relatedOn } from "../../components/left/LeftDoc";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* A tradeoff's page, or what shows when it isn't in the projects showing. */
export default function TradeoffPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const tradeoff = state.tradeoffs.find((t) => t.id === id);
  if (!tradeoff) return <Missing kind="tradeoff" id={id} />;
  return <TradeoffView state={state} tradeoff={tradeoff} route={route} />;
}

/*
 * A tradeoff, laid out as every doc page is. First where it sits, under its
 * side's Tradeoffs, its kind, product or technical, and its name. Every
 * tradeoff is chosen, so there's no figure to show. Then its benefit
 * beside its drawback, and under them its tabs: what was chosen, its body, and where
 * the code marks it. Beside them, always in sight, what it's related to: the docs
 * it's on, the expected outcomes it falls
 * short of on purpose, and the initiatives of the capabilities it covers.
 */
function TradeoffView({ state, tradeoff: t, route }: { state: DocqetState; tradeoff: Tradeoff; route: Route }) {
  const go = docGo(state);
  const capabilities = capabilitiesOn(state, t.on);

  const feedback = useFeedbackTab(state, { kind: "tradeoff", id: t.id });
  const updates = useUpdatesTab(state, { kind: "tradeoff", id: t.id });
  const tabs: TabDef[] = [ABOUT_TAB, { ...EVIDENCE_TAB, count: t.places.length || undefined }, ...feedback.tab, ...updates.tab];
  const tab = currentTab(route, tabs);

  return (
    <DocView title={plainTitle(t.name)} route={route}>
      <DocBody
        here={{ state, kind: "tradeoff", id: t.id }}
        trail={<Trail state={state} route={route} />}
        header={<LeftHeader kind="tradeoff" term="tradeoff" name="Tradeoff" note={tradeoffKind(t)} title={t.name} lede={t.description} />}
        related={
          <>
            <RelatedGroup label="On" items={relatedOn(state, t.on)} />
            <OutcomeGroup label="Falls short of" affected={t.affected} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Box sx={{ mb: 3 }}>
          <TradeoffSides tradeoff={t} />
        </Box>
        <Tabs tabs={tabs} current={tab} />
        {tab === FEEDBACK_TAB ? feedback.body : null}
        {tab === UPDATES_TAB ? updates.body : null}
        {tab === ABOUT_TAB.id ? <About {...go} kind="tradeoff" doc={t} /> : null}
        {tab === EVIDENCE_TAB.id ? <InTheCode state={state} places={t.places} /> : null}
      </DocBody>
    </DocView>
  );
}
