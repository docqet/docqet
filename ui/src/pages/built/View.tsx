// docqet:implements capability:how-its-built
import { Fragment } from "react";
import Box from "@mui/material/Box";
import { STABILITY } from "../../components/stability/stability";
import { TECHNICAL_NAMES } from "../../components/names";
import { initiativesOf } from "../../components/Initiatives";
import { expectedOutcome, gapsById, inRiskOrder, openDecisions, find, type DocqetState, type TechnicalDoc } from "../../state";
import { docHref, type Route } from "../../routes";
import { Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { Crumb, DocHeader, DocView, SectionCrumb, TrailSep, docGo, cardSx, tagSx, type DocPageProps } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import {
  DocBody,
  RelatedGroup,
  featuresOfCapabilities,
  relatedCapabilities,
  relatedConstraints,
  relatedFeatures,
  relatedInitiatives,
  relatedTechnical,
} from "../../components/doc/Related";
import { openTotal, OpenStat, OpenTab, type OpenHere } from "../../components/doc/Open";
import { DecidedTab } from "../../components/doc/DecidedTab";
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
 * sits, from How it's built down through the bigger components a component
 * is within, its name and sentence, and what's left open about it. Then,
 * beside its tabs, what it's related to: the capabilities that rely on it
 * or that it applies to, the archetype a component is, its parts, the
 * constraints a mechanism respects, and the initiatives of its
 * capabilities. Its first tab is how it's built, its fields and body, and
 * the rubric's outcomes it meets; the rest are what's left (its open
 * decisions and technical gaps), what's been decided (its tradeoffs), and
 * where it is in the code, from the annotations that implement or verify it.
 */
export function TechnicalPage({ doc, route, ...go }: DocPageProps & { doc: TechnicalDoc }) {
  const { state } = go;
  const capabilities = doc.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const outcomes = doc.meets.flatMap((id) => expectedOutcome(state.rubric, id) ?? []);
  const respects = doc.respects.flatMap((id) => find(state.constraints, id) ?? []);
  const parts = doc.parts.flatMap((id) => find(state.components, id) ?? []);
  const places = doc.evidence.implements.length + doc.evidence.verifies.length;
  const open = openOnTechnical(state, doc);
  const decided = doc.tradeoffs.length;
  const tabs: TabDef[] = [
    ABOUT_TAB,
    ...(outcomes.length ? [{ id: "outcomes", label: "Outcomes it meets", term: "rubric" as const, count: outcomes.length }] : []),
    { id: "open", label: "Gaps and decisions", term: "gap" as const, count: openTotal(open) || undefined },
    ...(decided ? [{ id: "decided", label: "Decided", count: decided }] : []),
    ...(places ? [{ id: "code", label: "In the code", term: "evidence" as const, count: places }] : []),
  ];
  const tab = currentTab(route, tabs);
  return (
    <DocView title={doc.name} route={route}>
      <DocHeader
        state={state}
        kind={doc.kind}
        doc={doc}
        trail={
          <>
            <SectionCrumb section="built" label="How it's built" />
            <WithinTrail state={state} doc={doc} />
          </>
        }
        stats={<OpenStat open={open} of={doc.name} tab="open" />}
      />
      <DocBody
        related={
          <>
            {/* A component lists the few capabilities that rely on it; a mechanism applies to every one in its project or product, so it names their features instead, to keep the rail short. */}
            {doc.kind === "component" ? (
              <RelatedGroup label="Relied on by" term="capability" items={relatedCapabilities(capabilities)} empty="No capability yet" />
            ) : (
              <RelatedGroup
                label={doc.applies === "product" ? "Applies across the product's features" : "Applies across its project's features"}
                term="feature"
                items={relatedFeatures(featuresOfCapabilities(state, capabilities))}
                empty="No feature yet"
              />
            )}
            {doc.archetype ? (
              <RelatedGroup label="Archetype">
                <Box component="span" sx={{ fontSize: 13.5 }}>
                  {doc.archetype}
                </Box>
              </RelatedGroup>
            ) : null}
            <RelatedGroup label="Parts" term="component" items={relatedTechnical(parts)} />
            <RelatedGroup label="Respects" term="constraint" items={relatedConstraints(respects)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind={doc.kind} doc={doc} />
        ) : tab === "outcomes" ? (
          <>
            {outcomes.length ? (
              <Section
                title="Outcomes it meets"
                count={outcomes.length}
                note="For each capability it serves, these count as met on its rubric, with the places in the code as evidence, unless a gap names one."
              >
                <Box sx={cardSx}>
                  <Box
                    component="ul"
                    sx={{ pl: 2.5, listStyle: "disc", fontSize: 13.5, "& > li": { py: "2px" }, "& > li::marker": { color: "text.disabled" } }}
                  >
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
            ) : null}
          </>
        ) : tab === "open" ? (
          <OpenTab {...go} open={open} here={doc} nothing="Nothing open: no open decisions or technical gaps are written down." />
        ) : tab === "decided" ? (
          <DecidedTab
            {...go}
            doc={doc}
            tradeoffs={doc.tradeoffs}
            tradeoffNote="Technical choices made on purpose, each with the benefit and drawback that came with it."
          />
        ) : (
          <Section title="In the code" term="evidence" count={places} note="Where the code says it implements or verifies it, from its annotations.">
            <EvidencePair state={state} doc={doc} />
          </Section>
        )}
      </DocBody>
    </DocView>
  );
}

/*
 * In a component's trail, after How it's built: the bigger components it's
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
export function openOnTechnical(state: DocqetState, doc: TechnicalDoc): OpenHere {
  const decisions = openDecisions(doc).length;
  return {
    holders: decisions ? [{ kind: doc.kind, doc }] : [],
    decisions,
    gaps: inRiskOrder(gapsById(state, doc.gaps), (g) => g).map((gap) => ({ gap })),
    risk: doc.risk,
  };
}
