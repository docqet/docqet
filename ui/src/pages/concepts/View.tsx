// docqet:implements capability:view-concepts
import Box from "@mui/material/Box";
import { ConceptIcon, related } from "../../components/Concepts";
import { Term } from "../../components/term/Term";
import { initiativesOf } from "../../components/Initiatives";
import { find, type Concept, type DocqetState, capabilitiesById } from "../../state";
import { docHref, type Route } from "../../routes";
import { Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, docTrail, DocView, docGo, faintSx, type DocPageProps } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import {
  DocBody,
  RelatedGroup,
  areasOfFeatures,
  featuresOfCapabilities,
  relatedAreas,
  relatedInitiatives,
  type RelatedItem,
} from "../../components/doc/Related";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { RuleList } from "../../components/doc/RuleList";
import { Missing } from "../../components/doc/Missing";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";

/* A concept's page, or what shows when it isn't in the projects showing. */
export default function ConceptView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const concept = find(state.concepts, id);
  if (!concept) return <Missing kind="concept" id={id} />;
  return <ConceptPage concept={concept} route={route} {...docGo(state)} />;
}

/*
 * A concept, laid out as every doc page is: where it sits in the language,
 * its name and sentence, and beside its tabs, what it's related to: the
 * areas of the capabilities that use it, the concepts it's related to, as
 * links rather than chips, since a chip's hover card would cover the rail,
 * and their initiatives. The features of those capabilities are left out of
 * the rail: Used by already names each one's feature. A concept has no
 * standing of its own, so it has no figures. Its first tab is what it
 * means, its fields and body, and the file it's written in, unless that says
 * nothing more than the header; the rest are the capabilities that use it,
 * least ready first, and the rules that refer to it. A concept is small, so
 * a tab with nothing in it is left out.
 */
export function ConceptPage({ concept, route, ...go }: DocPageProps & { concept: Concept }) {
  const { state } = go;
  const capabilities = capabilitiesById(state, concept.capabilities);
  const features = featuresOfCapabilities(state, capabilities);
  const rules = concept.rules.flatMap((id) => find(state.rules, id) ?? []);
  const others = related(state, concept);
  const feedback = useFeedbackTab(state, { kind: "concept", id: concept.id });
  const tabs: TabDef[] = [
    ABOUT_TAB,
    ...(capabilities.length ? [{ id: "capabilities", label: "Capabilities", term: "capability" as const, count: capabilities.length }] : []),
    ...(rules.length ? [{ id: "rules", label: "Rules", term: "rule" as const, count: rules.length }] : []),
    ...feedback.tab,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("concept", concept, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={concept.name} route={route}>
      <DocBody
        here={{ state, kind: "concept", id: concept.id }}
        trail={docTrail(state, concept, <Trail state={state} route={route} />)}
        header={<DocHeader state={state} kind="concept" doc={concept} />}
        related={
          <>
            <RelatedGroup through label="Areas" term="area" items={relatedAreas(areasOfFeatures(state, features))} />
            <RelatedGroup label="Related concepts" term="concept" items={relatedConcepts(others)} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === "about" ? (
          <About {...go} kind="concept" doc={concept}>
            <Box component="p" sx={{ fontSize: 13, color: "text.secondary" }}>
              Written in{" "}
              <Box component="code" sx={faintSx}>
                {concept.file}
              </Box>
            </Box>
          </About>
        ) : tab === FEEDBACK_TAB ? (
          feedback.body
        ) : tab === "capabilities" ? (
          <Section title="Capabilities" term="capability" note="Those that use the word, in whichever feature.">
            <CapabilityList state={state} capabilities={capabilities} />
          </Section>
        ) : (
          <Section
            title={
              <>
                <Term id="rule">Rules</Term> that refer to it
              </>
            }
          >
            <RuleList state={state} rules={rules} />
          </Section>
        )}
      </DocBody>
    </DocView>
  );
}

/* Related concepts as the rail lists them: a link each, with the concept icon. */
const relatedConcepts = (concepts: Concept[]): RelatedItem[] =>
  concepts.map((c) => ({ key: c.id, href: docHref("concept", c.id), icon: <ConceptIcon size={15} />, name: c.name }));
