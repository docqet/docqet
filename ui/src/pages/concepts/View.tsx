// docqet:implements capability:language
import Box from "@mui/material/Box";
import { ConceptChips, related } from "../../components/Concepts";
import { Term } from "../../components/term/Term";
import { CapabilityStability } from "../../components/CapabilityLabel";
import { NAMES } from "../../components/names";
import { initiativesOf } from "../../components/Initiatives";
import { byFeature, find, type Concept, type DocqetState, capabilitiesById } from "../../state";
import { docHref, type Route } from "../../routes";
import { Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, DocView, SectionCrumb, TrailSep, docGo, cardSx, Crumb, faintSx, type DocPageProps } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import {
  DocBody,
  RelatedGroup,
  areasOfFeatures,
  featuresOfCapabilities,
  relatedAreas,
  relatedFeatures,
  relatedInitiatives,
} from "../../components/doc/Related";
import { RuleTable } from "../../components/doc/RuleTable";
import { DocRows } from "../../components/doc/DocRows";
import { Missing } from "../../components/doc/Missing";

/* A concept's page, or what shows when it isn't in the projects showing. */
export default function ConceptView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const concept = find(state.concepts, id);
  if (!concept) return <Missing kind="concept" id={id} />;
  return <ConceptPage concept={concept} route={route} {...docGo(state)} />;
}

/*
 * A concept, laid out as every doc page is: where it sits in the language,
 * its name and sentence, and beside its tabs, what it's related to: the
 * concepts it's related to, the features and areas of the capabilities that
 * use it, and their initiatives. A concept has no standing of its own, so it
 * has no figures. Its first tab is what it means, its fields and body, and
 * the file it's written in; the rest are the capabilities that use it and
 * the rules that refer to it. A concept is small, so a tab with nothing in
 * it is left out.
 */
export function ConceptPage({ concept, route, ...go }: DocPageProps & { concept: Concept }) {
  const { state, onConcept } = go;
  const capabilities = capabilitiesById(state, concept.capabilities);
  const features = featuresOfCapabilities(state, capabilities);
  const groups = byFeature(state, concept.capabilities);
  const rules = concept.rules.flatMap((id) => find(state.rules, id) ?? []);
  const others = related(state, concept);
  const tabs: TabDef[] = [
    ABOUT_TAB,
    ...(concept.capabilities.length ? [{ id: "used", label: "Used by", term: "capability" as const, count: concept.capabilities.length }] : []),
    ...(rules.length ? [{ id: "rules", label: "Rules", term: "rule" as const, count: rules.length }] : []),
  ];
  const tab = currentTab(route, tabs);
  return (
    <DocView title={concept.name} route={route}>
      <DocHeader
        state={state}
        kind="concept"
        doc={concept}
        trail={
          <>
            <SectionCrumb section="language" label="Language" />
            <TrailSep />
            <SectionCrumb section="language" label="Concepts" tab="concepts" />
          </>
        }
        stats={null}
      />
      <DocBody
        related={
          <>
            {others.length ? (
              <RelatedGroup label="Related concepts" term="concept">
                <ConceptChips concepts={others} onOpen={onConcept} />
              </RelatedGroup>
            ) : null}
            <RelatedGroup label="Features" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup label="Areas" term="area" items={relatedAreas(areasOfFeatures(state, features))} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="concept" doc={concept}>
            <Box component="p" sx={{ fontSize: 13, color: "text.secondary" }}>
              Written in{" "}
              <Box component="code" sx={faintSx}>
                {concept.file}
              </Box>
            </Box>
          </About>
        ) : tab === "used" ? (
          groups.map(({ feature, capabilities }) => (
            <Section
              key={feature?.id ?? ""}
              title={
                feature ? (
                  <Crumb href={docHref("feature", feature.id)} icon={NAMES.feature.icon}>
                    {feature.name}
                  </Crumb>
                ) : (
                  "Not in a feature"
                )
              }
              count={capabilities.length}
            >
              <Box sx={cardSx}>
                <DocRows
                  rows={capabilities.map((c) => ({
                    key: c.id,
                    href: docHref("capability", c.id),
                    icon: NAMES.capability.icon,
                    name: c.name,
                    summary: c.description,
                    mark: <CapabilityStability level={c.stability} name={c.name} focusable={false} />,
                  }))}
                />
              </Box>
            </Section>
          ))
        ) : (
          <Section
            title={
              <>
                <Term id="rule">Rules</Term> that refer to it
              </>
            }
            count={rules.length}
          >
            <RuleTable rules={rules} />
          </Section>
        )}
      </DocBody>
    </DocView>
  );
}
