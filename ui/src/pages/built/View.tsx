// docqet:implements capability:view-mechanisms capability:view-components
import Box from "@mui/material/Box";
import { STABILITY } from "../../components/stability/stability";
import { initiativesOf } from "../../components/Initiatives";
import { LeftLabel } from "../../components/left/LeftMark";
import { TradeoffRows } from "../../components/TradeoffRows";
import { VERDICT_NAMES, verdictCounts } from "../../components/risk/RiskScore";
import { decisionsById, expectedOutcome, gapsById, inRiskOrder, find, tradeoffsById, type Capability, type DocqetState, type TechnicalDoc } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, docGo, cardSx, tabHref, tagSx, type DocPageProps } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { DocBody, RelatedGroup, relatedConstraints, relatedInitiatives } from "../../components/doc/Related";
import { DECISIONS_TAB, DecisionsTab, GAPS_TAB, GapsTab, openTabs, openTotal, type OpenHere } from "../../components/doc/Open";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { TechnicalRows } from "../../components/Technical";
import { EvidencePair } from "../../components/doc/EvidencePair";
import { Missing } from "../../components/doc/Missing";
import { Trail } from "../../components/doc/Trail";

/* A mechanism's or component's page, or what shows when it isn't in the projects showing. */
export default function TechnicalView({ state, kind, id, route }: { state: DocqetState; kind: "mechanism" | "component"; id: string; route: Route }) {
  const doc = find(kind === "mechanism" ? state.mechanisms : state.components, id);
  if (!doc) return <Missing kind={kind} id={id} />;
  return <TechnicalPage doc={doc} route={route} {...docGo(state)} />;
}

/*
 * A mechanism or component, laid out as every doc page is. First where it
 * sits, from Mechanisms or Components down through the bigger components a component
 * is within, and its name and sentence. Then two figures: its open gaps, with how risky they are in words, and its
 * tradeoffs. Beside its tabs, what it's related to: the constraints it
 * respects, for a component the archetype it is, and the initiatives of the
 * capabilities it serves. The component it's within is the trail's. The
 * docs don't link mechanisms and components to each other, so neither names
 * the other. Its first tab is how it's built, its fields and body, unless
 * that says nothing more than the header; then its reach, the capabilities
 * it applies to or that rely on it; a component's parts; the rubric's
 * outcomes it meets; its evidence, where the code implements or verifies
 * it; its tradeoffs; and its gaps and its open decisions, each a tab of its
 * own, each only when it has some.
 */
export function TechnicalPage({ doc, route, ...go }: DocPageProps & { doc: TechnicalDoc }) {
  const { state } = go;
  const capabilities = doc.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const outcomes = doc.meets.flatMap((id) => expectedOutcome(state.rubric, id) ?? []);
  const respects = doc.respects.flatMap((id) => find(state.constraints, id) ?? []);
  const parts = doc.parts.flatMap((id) => find(state.components, id) ?? []);
  const places = doc.evidence.implements.length + doc.evidence.verifies.length;
  const open = openOnTechnical(state, doc);
  const tradeoffs = doc.tradeoffs.length;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    ...(capabilities.length ? [{ id: "capabilities", label: "Capabilities", term: "capability" as const, count: capabilities.length }] : []),
    ...(parts.length ? [{ id: "parts", label: "Parts", term: "component" as const, count: parts.length }] : []),
    ...(outcomes.length ? [{ id: "outcomes", label: "Outcomes", term: "rubric" as const, count: outcomes.length }] : []),
    ...(places ? [{ id: "evidence", label: "Evidence", term: "evidence" as const, count: places }] : []),
    ...(tradeoffs ? [{ id: "tradeoffs", label: "Tradeoffs", term: "tradeoff" as const, count: tradeoffs }] : []),
    ...openTabs(open),
  ];
  const landing = landingTab(tabs, aboutIsEmpty(doc.kind, doc, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={doc.name} route={route}>
      <DocHeader
        state={state}
        kind={doc.kind}
        doc={doc}
        trail={<Trail state={state} route={route} />}
        stats={
          <>
            <OpenGapsStat open={open} capabilities={capabilities} href={openTotal(open) ? tabHref(open.gaps.length ? GAPS_TAB : DECISIONS_TAB) : undefined} />
            <Stat label="Tradeoffs" term="tradeoff" value={tradeoffs || "None"} href={tradeoffs ? tabHref("tradeoffs") : undefined} />
          </>
        }
      />
      <DocBody
        here={{ state, kind: doc.kind, id: doc.id }}
        related={
          <>
            <RelatedGroup label="Respects" term="constraint" items={relatedConstraints(respects)} />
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
        ) : tab === "capabilities" ? (
          <Section
            title="Capabilities"
            term="capability"
            note={`${doc.kind === "mechanism" ? "Those it applies to" : "Those relying on it"}, least ready first, each with the feature it's in.`}
          >
            {capabilities.length ? <CapabilityTable state={state} capabilities={capabilities} features /> : <Empty>None of them is showing.</Empty>}
          </Section>
        ) : tab === "parts" ? (
          <Section title="Parts" term="component" note="The smaller components within it.">
            <Box sx={cardSx}>
              <TechnicalRows state={state} docs={parts} />
            </Box>
          </Section>
        ) : tab === "outcomes" ? (
          <Section
            title="Outcomes"
            note="For each capability it serves, these count as met on its rubric, with the places in the code as evidence, unless a gap names one."
          >
            <Box sx={cardSx}>
              <Box component="ul" sx={{ pl: 2.5, listStyle: "disc", fontSize: 13.5, "& > li": { py: "2px" }, "& > li::marker": { color: "text.disabled" } }}>
                {outcomes.map(({ outcome, quality }) => (
                  <li key={outcome.id}>
                    {outcome.text}
                    {/* Its quality and level, as a tag under it. */}
                    <Box
                      component="span"
                      sx={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: "4px 10px",
                        mt: "3px",
                        mb: "2px",
                        fontSize: 12,
                        color: "text.disabled",
                      }}
                    >
                      <Box component="span" sx={tagSx}>
                        {quality.name} · {STABILITY[outcome.level].name}
                      </Box>
                    </Box>
                  </li>
                ))}
              </Box>
            </Box>
          </Section>
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={open} />
        ) : tab === DECISIONS_TAB ? (
          <DecisionsTab state={state} open={open} />
        ) : tab === "tradeoffs" ? (
          <Section
            title={<LeftLabel kind="tradeoff" size={16} />}
            note="Technical choices made on purpose, each with the benefit and drawback that came with it."
          >
            <TradeoffRows state={state} tradeoffs={tradeoffsById(state, doc.tradeoffs)} here={doc} />
          </Section>
        ) : (
          <Section title="Evidence" term="evidence" note="Where the code says it implements or verifies it, from its annotations.">
            <EvidencePair state={state} doc={doc} />
          </Section>
        )}
      </DocBody>
    </DocView>
  );
}

/*
 * Its open gaps as a figure: how many, and how risky in words, such as "All
 * acceptable" or "1 unacceptable · 2 acceptable", with its open decisions
 * after, so none is hidden. Warning while any is unacceptable; fine only
 * once something it serves has started and nothing is open, since nothing
 * open on what isn't started says nothing.
 */
function OpenGapsStat({ open, capabilities, href }: { open: OpenHere; capabilities: Capability[]; href?: string }) {
  const n = open.gaps.length;
  const verdicts = gapVerdicts(open);
  const decisions = open.decisions.length ? `${open.decisions.length} open decision${open.decisions.length === 1 ? "" : "s"}` : null;
  const started = capabilities.some((c) => c.stability);
  return (
    <Stat
      label="Open gaps"
      term="gap"
      value={n || "None"}
      note={[verdicts, decisions].filter(Boolean).join(" · ") || undefined}
      tone={open.risk.verdict === "unacceptable" ? "warn" : !openTotal(open) && started ? "ok" : undefined}
      href={href}
    />
  );
}

/* How risky some gaps are, in words: one verdict for all of them, or how many fall in each. Nothing with no gaps. */
function gapVerdicts(open: OpenHere): string | null {
  const n = open.gaps.length;
  if (!n || !open.risk.verdict) return null;
  const one = open.risk.counts[open.risk.verdict] === n;
  if (!one) return verdictCounts(open.risk);
  const name = VERDICT_NAMES[open.risk.verdict].name;
  return n === 1 ? name : `All ${name.toLowerCase()}`;
}

/* What's open about a mechanism or component: its own open decisions and technical gaps. */
function openOnTechnical(state: DocqetState, doc: TechnicalDoc): OpenHere {
  return {
    decisions: decisionsById(state, doc.decisions),
    gaps: inRiskOrder(gapsById(state, doc.gaps), (g) => g).map((gap) => ({ gap })),
    risk: doc.risk,
  };
}
