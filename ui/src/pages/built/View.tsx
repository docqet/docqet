// docqet:implements capability:view-mechanisms capability:view-components
import Box from "@mui/material/Box";
import { STABILITY, STABILITY_LEVEL_IDS } from "../../components/stability/stability";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { plural } from "../../components/names";
import { RiskItemFigure } from "../../components/left/LeftDoc";
import { initiativesOf } from "../../components/Initiatives";
import { decisionsById, expectedOutcome, gapsById, inRiskOrder, find, type Capability, type DocqetState, type Level, type TechnicalDoc } from "../../state";
import { type Route } from "../../routes";
import { Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, docTrail, DocView, docGo, tabHref, tagSx, type DocPageProps } from "../../components/doc/DocPage";
import { Listing } from "../../components/list/Listing";
import { LevelMark } from "../../components/indexParts";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { DocBody, RelatedGroup, relatedInitiatives } from "../../components/doc/Related";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openTabs, type OpenHere } from "../../components/doc/Open";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { TradeoffsTab } from "../../components/doc/TradeoffsTab";
import { RuleList } from "../../components/doc/RuleList";
import { TechnicalList } from "../../components/Technical";
import { EvidenceListing } from "../../components/doc/EvidenceListing";
import { Missing } from "../../components/doc/Missing";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* A mechanism's or component's page, or what shows when it isn't in the projects showing. */
export default function TechnicalView({ state, kind, id, route }: { state: DocqetState; kind: "mechanism" | "component"; id: string; route: Route }) {
  const doc = find(kind === "mechanism" ? state.mechanisms : state.components, id);
  if (!doc) return <Missing kind={kind} id={id} />;
  return <TechnicalPage doc={doc} route={route} {...docGo(state)} />;
}

/*
 * A mechanism or component, laid out as every doc page is. First where it
 * sits, from Mechanisms or Components down through the bigger components a component
 * is within, and its name and sentence. Then two figures: the strictest
 * level of the capabilities relying on it, and its biggest risk, the
 * riskiest gap or rated decision open on it. Beside its tabs, what it's
 * related to: for a component the archetype it is, and the initiatives of
 * the capabilities it serves. The component it's within is the trail's. The
 * docs don't link mechanisms and components to each other, so neither names
 * the other. Its first tab is how it's built, its fields and body, unless
 * that says nothing more than the header; then its reach, the capabilities
 * it applies to or that rely on it; the technical rules it follows, each
 * with how it stands on it; a component's parts; the rubric's
 * outcomes it meets; its evidence, where the code implements or verifies
 * it; its tradeoffs; and its gaps and its open decisions, each a tab of its
 * own, each only when it has some.
 */
export function TechnicalPage({ doc, route, ...go }: DocPageProps & { doc: TechnicalDoc }) {
  const { state } = go;
  const capabilities = doc.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const outcomes = doc.meets.flatMap((id) => expectedOutcome(state.rubric, id) ?? []);
  const rules = doc.rules.flatMap((id) => find(state.rules, id) ?? []);
  const notHeld = rules.filter((r) => doc.ruleStandings[r.id] === "gap").length;
  const parts = doc.parts.flatMap((id) => find(state.components, id) ?? []);
  const places = doc.evidence.implements.length + doc.evidence.verifies.length;
  const open = openOnTechnical(state, doc);
  const tradeoffs = doc.tradeoffs.length;
  const feedback = useFeedbackTab(state, { kind: doc.kind, id: doc.id });
  const updates = useUpdatesTab(state, { kind: doc.kind, id: doc.id });
  const tabs: TabDef[] = [
    ABOUT_TAB,
    ...(capabilities.length ? [{ id: "capabilities", label: "Capabilities", term: "capability" as const, count: capabilities.length }] : []),
    ...(rules.length ? [{ id: "rules", label: notHeld ? `Rules · ${notHeld} not held` : "Rules", term: "rule" as const, count: rules.length }] : []),
    ...(parts.length ? [{ id: "parts", label: "Parts", term: "component" as const, count: parts.length }] : []),
    ...(outcomes.length ? [{ id: "outcomes", label: "Outcomes", term: "rubric" as const, count: outcomes.length }] : []),
    ...(places ? [{ id: "evidence", label: "Evidence", term: "evidence" as const, count: places }] : []),
    ...(tradeoffs ? [{ id: "tradeoffs", label: "Tradeoffs", term: "tradeoff" as const, count: tradeoffs }] : []),
    ...openTabs(open),
    ...feedback.tab,
    ...updates.tab,
  ];
  const landing = landingTab(tabs, aboutIsEmpty(doc.kind, doc, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={doc.name} route={route}>
      <DocBody
        here={{ state, kind: doc.kind, id: doc.id }}
        trail={docTrail(state, doc, <Trail state={state} route={route} />)}
        header={<DocHeader state={state} kind={doc.kind} doc={doc} />}
        figures={
          <>
            <StrictestFigure capabilities={capabilities} />
            <OpenRiskFigure open={open} capabilities={capabilities} />
          </>
        }
        related={
          <>
            {doc.kind === "component" && doc.archetype ? (
              <RelatedGroup label="Archetype" term="archetype">
                <Box component="span" sx={{ fontSize: 13.5 }}>
                  {doc.archetype}
                </Box>
              </RelatedGroup>
            ) : null}
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind={doc.kind} doc={doc} />
        ) : tab === FEEDBACK_TAB ? (
          feedback.body
        ) : tab === UPDATES_TAB ? (
          updates.body
        ) : tab === "capabilities" ? (
          <Section
            title="Capabilities"
            term="capability"
            note={`${doc.kind === "mechanism" ? "Those it applies to" : "Those relying on it"}, in whichever feature.`}
          >
            <CapabilityList state={state} capabilities={capabilities} empty="None of them is showing." />
          </Section>
        ) : tab === "rules" ? (
          <Section
            title="Rules"
            term="rule"
            note="The technical rules it follows. Following one says it holds. Evidence is optional: one with none holds on trust, unless a gap says it isn't held yet."
          >
            <RuleList state={state} rules={rules} follower={doc} />
          </Section>
        ) : tab === "parts" ? (
          <Section title="Parts" term="component" note="The smaller components within it.">
            <TechnicalList kind="component" docs={parts} empty="No component is within it." />
          </Section>
        ) : tab === "outcomes" ? (
          <Section
            title="Outcomes"
            note="For each capability it serves, these count as met on its rubric, with the places in the code as evidence, unless a gap names one."
          >
            <Listing
              rows={outcomes}
              rowKey={({ outcome }) => outcome.id}
              href={() => undefined}
              of={{ one: "outcome", many: "outcomes" }}
              title={null}
              search={({ outcome, quality }) => `${outcome.name} ${outcome.expectation} ${quality.name}`}
              item={({ outcome, quality }) => ({
                lead: <LevelMark name={outcome.name} level={outcome.level} />,
                title: outcome.name,
                tags: (
                  <Box component="span" sx={tagSx}>
                    {quality.name} · {STABILITY[outcome.level].name}
                  </Box>
                ),
              })}
              leadWidth={40}
            />
          </Section>
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : tab === "tradeoffs" ? (
          <TradeoffsTab
            {...go}
            doc={doc}
            tradeoffs={doc.tradeoffs}
            note="Technical choices made on purpose, each with the benefit and drawback that came with it."
          />
        ) : (
          <Section title="Evidence" term="evidence" note="Where the code says it implements or verifies it, from its annotations.">
            <EvidenceListing state={state} evidence={doc.evidence} />
          </Section>
        )}
      </DocBody>
    </DocView>
  );
}

/*
 * The strictest level among the capabilities relying on it, as a figure:
 * what it has to hold to, since a part several capabilities share holds to
 * the strictest of their levels. Drafts don't count, as nothing is
 * expected of them yet. It links to the capabilities relying on it.
 */
function StrictestFigure({ capabilities }: { capabilities: Capability[] }) {
  const started = capabilities.filter((c) => c.stability);
  const top = started.reduce<Level | null>(
    (best, c) => (!best || STABILITY_LEVEL_IDS.indexOf(c.stability!) > STABILITY_LEVEL_IDS.indexOf(best) ? c.stability : best),
    null,
  );
  const href = capabilities.length ? tabHref("capabilities") : undefined;
  if (!capabilities.length) return <Stat label="Strictest level relying on it" term="stability" value="None" note="Nothing relies on it yet" />;
  if (!top)
    return (
      <Stat label="Strictest level relying on it" term="stability" value="Draft" note="Only drafts rely on it, so nothing is expected of it yet" href={href} />
    );
  const at = started.filter((c) => c.stability === top).length;
  return (
    <Stat
      label="Strictest level relying on it"
      term="stability"
      value={<StabilityMark level={top} size="long" />}
      note={`${plural(at, "capability", "capabilities")} at ${STABILITY[top].name}, of ${capabilities.length} relying on it`}
      href={href}
    />
  );
}

/*
 * The riskiest gap or rated decision open on it, drawn as a risk is, by
 * name, as every page with something open shows it. Fine only once
 * something it serves has started and nothing is open, since nothing open
 * on what isn't started says nothing.
 */
function OpenRiskFigure({ open, capabilities }: { open: OpenHere; capabilities: Capability[] }) {
  const items = [
    ...open.gaps.map(({ gap }) => ({ score: gap.risk.score, item: { gap, decision: null } })),
    ...open.decisions.flatMap((d) => (d.risk && d.impact && d.likelihood && d.reach ? [{ score: d.risk.score, item: { gap: null, decision: d } }] : [])),
  ];
  if (!items.length) {
    const unrated = open.decisions.length;
    return (
      <Stat
        label="Biggest risk"
        term="risk"
        value="Nothing open"
        tone={capabilities.some((c) => c.stability) && !unrated ? "ok" : undefined}
        note={unrated ? `${plural(unrated, "open decision", "open decisions")}, not rated` : "No gaps or rated decisions on it"}
        href={unrated ? tabHref(DECISIONS_TAB) : undefined}
      />
    );
  }
  const top = items.reduce((a, b) => (b.score > a.score ? b : a));
  return <RiskItemFigure score={top.score} item={top.item} note={top.item.gap ? "Gap" : "Open decision"} />;
}

/* What's open about a mechanism or component: its own open decisions and technical gaps. */
function openOnTechnical(state: DocqetState, doc: TechnicalDoc): OpenHere {
  return {
    decisions: decisionsById(state, doc.decisions),
    gaps: inRiskOrder(gapsById(state, doc.gaps), (g) => g).map((gap) => ({ gap })),
    risk: doc.risk,
  };
}
