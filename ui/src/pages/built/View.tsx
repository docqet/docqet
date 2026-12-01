// docqet:implements capability:how-its-built
import { Fragment } from "react";
import Box from "@mui/material/Box";
import { STABILITY } from "../../components/stability/stability";
import { TECHNICAL_NAMES } from "../../components/names";
import { initiativesOf } from "../../components/Initiatives";
import { LeftLabel } from "../../components/left/LeftMark";
import { TradeoffRows } from "../../components/TradeoffRows";
import { GapRows } from "../../components/risk/GapRows";
import { VERDICT_NAMES, verdictCounts } from "../../components/risk/RiskScore";
import { decisionsById, expectedOutcome, gapsById, inRiskOrder, find, tradeoffsById, type Capability, type DocqetState, type TechnicalDoc } from "../../state";
import { docHref, type Route } from "../../routes";
import { Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { Crumb, DocHeader, DocView, SectionCrumb, TrailSep, docGo, cardSx, tabHref, tagSx, type DocGo, type DocPageProps } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import {
  DocBody,
  RelatedGroup,
  levelSummary,
  relatedCapabilities,
  relatedConstraints,
  relatedInitiatives,
  relatedTechnical,
} from "../../components/doc/Related";
import { openTotal, type OpenHere } from "../../components/doc/Open";
import { DecisionList } from "../../components/Fields";
import { EvidencePair } from "../../components/doc/EvidencePair";
import { Missing } from "../../components/doc/Missing";

/* A mechanism's or component's page, or what shows when it isn't in the projects showing. */
export default function TechnicalView({ state, kind, id, route }: { state: DocqetState; kind: "mechanism" | "component"; id: string; route: Route }) {
  const doc = find(kind === "mechanism" ? state.mechanisms : state.components, id);
  if (!doc) return <Missing kind={kind} id={id} />;
  return <TechnicalPage doc={doc} route={route} {...docGo(state)} />;
}

/*
 * A mechanism or component, laid out as every doc page is. First where it
 * sits, from Mechanisms or Components down through the bigger components a component
 * is within, and its name and sentence. Then three figures: how many
 * capabilities it applies to, or rely on it, by level; its open gaps, with
 * how risky they are in words; and its tradeoffs. Beside its tabs, what it's
 * related to: for a mechanism, the capabilities it applies to and the
 * constraints it respects; for a component, the archetype it is, explained,
 * the component it's within, its parts, then the capabilities that rely on
 * it, so its place in the code isn't pushed down by a long list; and for
 * both, the initiatives of those capabilities. The docs don't link
 * mechanisms and components to each other, so neither names the other.
 * Its first tab is how it's built, its fields and body, unless that says
 * nothing more than the header; then the rubric's outcomes it meets, its
 * open decisions and technical gaps, every one shown, its tradeoffs, and
 * where it is in the code, from the annotations that implement or verify
 * it, each only when it has some.
 */
export function TechnicalPage({ doc, route, ...go }: DocPageProps & { doc: TechnicalDoc }) {
  const { state } = go;
  const capabilities = doc.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const outcomes = doc.meets.flatMap((id) => expectedOutcome(state.rubric, id) ?? []);
  const respects = doc.respects.flatMap((id) => find(state.constraints, id) ?? []);
  const parts = doc.parts.flatMap((id) => find(state.components, id) ?? []);
  const within = doc.within ? find(state.components, doc.within) : undefined;
  const places = doc.evidence.implements.length + doc.evidence.verifies.length;
  const open = openOnTechnical(state, doc);
  const tradeoffs = doc.tradeoffs.length;
  const reach = doc.kind === "mechanism" ? "Applies to" : "Relied on by";
  const tabs: TabDef[] = [
    ABOUT_TAB,
    ...(outcomes.length ? [{ id: "outcomes", label: "Outcomes it meets", term: "rubric" as const, count: outcomes.length }] : []),
    ...(openTotal(open) ? [{ id: "open", label: "Gaps and decisions", term: "gap" as const, count: openTotal(open) }] : []),
    ...(tradeoffs ? [{ id: "tradeoffs", label: "Tradeoffs", term: "tradeoff" as const, count: tradeoffs }] : []),
    ...(places ? [{ id: "code", label: "In the code", term: "evidence" as const, count: places }] : []),
  ];
  const landing = landingTab(tabs, aboutIsEmpty(doc.kind, doc, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={doc.name} route={route}>
      <DocHeader
        state={state}
        kind={doc.kind}
        doc={doc}
        trail={
          <>
            <SectionCrumb section={doc.kind === "mechanism" ? "mechanisms" : "components"} label={doc.kind === "mechanism" ? "Mechanisms" : "Components"} />
            <WithinTrail state={state} doc={doc} />
          </>
        }
        stats={
          <>
            <OpenGapsStat open={open} capabilities={capabilities} href={openTotal(open) ? tabHref("open") : undefined} />
            <Stat label="Tradeoffs" term="tradeoff" value={tradeoffs || "None"} href={tradeoffs ? tabHref("tradeoffs") : undefined} />
          </>
        }
      />
      <DocBody
        related={
          doc.kind === "mechanism" ? (
            <>
              <RelatedGroup label="Respects" term="constraint" items={relatedConstraints(respects)} />
              <RelatedGroup label={reach} term="capability" items={relatedCapabilities(capabilities)} summary={levelSummary(capabilities)} />
              <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
            </>
          ) : (
            <>
              <RelatedGroup label="Respects" term="constraint" items={relatedConstraints(respects)} />
              <RelatedGroup label={reach} term="capability" items={relatedCapabilities(capabilities)} summary={levelSummary(capabilities)} />
              {doc.archetype ? (
                <RelatedGroup label="Archetype" term="archetype">
                  <Box component="span" sx={{ fontSize: 13.5 }}>
                    {doc.archetype}
                  </Box>
                </RelatedGroup>
              ) : null}
              <RelatedGroup label="Within" term="component" items={relatedTechnical(within ? [within] : [])} />
              <RelatedGroup label="Parts" term="component" items={relatedTechnical(parts)} />
              <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
            </>
          )
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind={doc.kind} doc={doc} />
        ) : tab === "outcomes" ? (
          <Section
            title="Outcomes it meets"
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
        ) : tab === "open" ? (
          <OpenOnTechnical {...go} doc={doc} open={open} />
        ) : tab === "tradeoffs" ? (
          <Section
            title={<LeftLabel kind="tradeoff" size={16} />}
            note="Technical choices made on purpose, each with the benefit and drawback that came with it."
          >
            <TradeoffRows state={state} tradeoffs={tradeoffsById(state, doc.tradeoffs)} here={doc} />
          </Section>
        ) : (
          <Section title="In the code" term="evidence" note="Where the code says it implements or verifies it, from its annotations.">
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

/*
 * The Gaps and decisions tab: its open decisions, then its gaps, riskiest
 * first, every one shown rather than the acceptable folded, since a
 * mechanism or component has few. Each list's count shows only beside the
 * other's, since alone it's the tab's.
 */
function OpenOnTechnical({ doc, open, ...go }: DocGo & { doc: TechnicalDoc; open: OpenHere }) {
  const { state } = go;
  const both = open.decisions.length > 0 && open.gaps.length > 0;
  return (
    <>
      {open.decisions.length ? (
        <Section
          title={<LeftLabel kind="decision" size={16} />}
          count={both ? open.decisions.length : undefined}
          note="Questions not settled yet: each answer changes what's intended."
        >
          <Box sx={cardSx}>
            <DecisionList decisions={open.decisions} here={doc} go={go} />
          </Box>
        </Section>
      ) : null}
      {open.gaps.length ? (
        <Section
          title={
            <LeftLabel kind="technical-gap" term="gap" size={16}>
              Gaps
            </LeftLabel>
          }
          count={both ? open.gaps.length : undefined}
          note="By risk, worst first; open a score to see how it's worked out."
        >
          <GapRows state={state} rows={open.gaps} here={doc} allOpen />
        </Section>
      ) : null}
    </>
  );
}

/*
 * In a component's trail, after Components: the bigger components it's
 * within, outermost first, each a link to its page, so a newcomer can go
 * back up from a small part to the big runnable one it's inside. Nothing
 * for a mechanism or a component within none. A loop in what's within what
 * stops where it would come round again.
 */
function WithinTrail({ state, doc }: { state: DocqetState; doc: TechnicalDoc }) {
  const chain: { id: string; name: string }[] = [];
  const seen = new Set([doc.id]);
  for (let id = doc.within; id && !seen.has(id);) {
    seen.add(id);
    const up = find(state.components, id);
    chain.unshift({ id, name: up?.name ?? id });
    id = up?.within ?? null;
  }
  return (
    <>
      {chain.map((c) => (
        <Fragment key={c.id}>
          <TrailSep />
          <Crumb href={docHref("component", c.id)} icon={TECHNICAL_NAMES.component.icon}>
            {c.name}
          </Crumb>
        </Fragment>
      ))}
    </>
  );
}

/* What's open about a mechanism or component: its own open decisions and technical gaps. */
function openOnTechnical(state: DocqetState, doc: TechnicalDoc): OpenHere {
  return {
    decisions: decisionsById(state, doc.decisions),
    gaps: inRiskOrder(gapsById(state, doc.gaps), (g) => g).map((gap) => ({ gap })),
    risk: doc.risk,
  };
}
