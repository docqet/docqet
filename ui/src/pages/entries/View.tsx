// docqet:implements capability:view-entries
import Box from "@mui/material/Box";
import { EntriesUsed, EntryList } from "../../components/Entries";
import { initiativesOf } from "../../components/Initiatives";
import { entryAndParts, entryCapabilities, find, type DocqetState, type Entry } from "../../state";
import { type Route } from "../../routes";
import { Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, docTrail, DocView, docGo, faintSx, type DocPageProps } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { Missing } from "../../components/doc/Missing";
import { DocBody, RelatedGroup, featuresOfCapabilities, relatedConcepts, relatedFeatures, relatedInitiatives } from "../../components/doc/Related";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* An entry's page, or what shows when it isn't in the projects showing. */
export default function EntryView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const entry = find(state.entries, id);
  if (!entry) return <Missing kind="entry" id={id} />;
  return <EntryPage entry={entry} route={route} {...docGo(state)} />;
}

/*
 * An entry, laid out as a concept's page is: under Entries and what it's
 * within, its name and sentence, and beside its tabs, what it's related to:
 * the features of the capabilities that use it or anything within it, the
 * concept that says what it is, and their initiatives. Like a concept, it
 * has no standing of its own, so it has no figures. Its tabs: what it is and
 * the file it's written in, the capabilities that use it, and the entries
 * directly within it. An entry is small, so a tab with nothing in it is left
 * out.
 */
export function EntryPage({ entry, route, ...go }: DocPageProps & { entry: Entry }) {
  const { state } = go;
  const all = entryAndParts(state, entry);
  const capabilities = entryCapabilities(state, entry);
  const parts = entry.parts.flatMap((id) => find(state.entries, id) ?? []);
  const kind = entry.is ? find(state.concepts, entry.is) : undefined;
  const feedback = useFeedbackTab(state, { kind: "entry", id: entry.id });
  const updates = useUpdatesTab(state, { kind: "entry", id: entry.id });
  const tabs: TabDef[] = [
    ABOUT_TAB,
    ...(capabilities.length ? [{ id: "capabilities", label: "Capabilities", term: "capability" as const, count: capabilities.length }] : []),
    ...(parts.length ? [{ id: "parts", label: "Entries within it", term: "entry" as const, count: parts.length }] : []),
    ...feedback.tab,
    ...updates.tab,
  ];
  const landing = landingTab(tabs, aboutIsEmpty("entry", entry, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={entry.name} route={route}>
      <DocBody
        here={{ state, kind: "entry", id: entry.id }}
        trail={docTrail(state, entry, <Trail state={state} route={route} />)}
        header={<DocHeader state={state} kind="entry" doc={entry} />}
        related={
          <>
            <RelatedGroup through label="Features" term="feature" items={relatedFeatures(featuresOfCapabilities(state, capabilities))} />
            <RelatedGroup label="Concepts" term="concept" items={relatedConcepts(kind ? [kind] : [])} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === FEEDBACK_TAB ? (
          feedback.body
        ) : tab === UPDATES_TAB ? (
          updates.body
        ) : tab === "capabilities" ? (
          <Section title="Capabilities" term="capability" note={parts.length ? "Those that use it or anything within it." : "Those that use it."}>
            <CapabilityList
              state={state}
              capabilities={capabilities}
              extra={
                parts.length ? [{ id: "uses", head: "Uses", term: "entry", cell: (c) => <EntriesUsed capability={c} entry={entry} all={all} /> }] : undefined
              }
            />
          </Section>
        ) : tab === "parts" ? (
          <Section title="Entries within it" term="entry" note="Those directly within it.">
            <EntryList state={state} entries={parts} within={entry.id} />
          </Section>
        ) : (
          <About {...go} kind="entry" doc={entry}>
            <Box component="p" sx={{ fontSize: 13, color: "text.secondary" }}>
              Written in{" "}
              <Box component="code" sx={faintSx}>
                {entry.file}
              </Box>
            </Box>
          </About>
        )}
      </DocBody>
    </DocView>
  );
}
