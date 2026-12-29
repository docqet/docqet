// docqet:implements capability:view-updates
import { peekRef, type PeekAt } from "../../routes";
import { docOf, type DocqetState } from "../../state";
import { Section, type TabDef } from "../shell/layout";
import { StabilityMark } from "../stability/StabilityMark";
import { useUpdates } from "./data";
import { UpdatesListing } from "./UpdatesListing";

export const UPDATES_TAB = "updates";

/* The kinds whose capabilities' updates are theirs too. */
const HOLDS: PeekAt["kind"][] = ["feature", "area", "initiative", "persona", "problem"];

/*
 * A doc page's Updates tab: what users have been told about the doc and its
 * capabilities, drafts among them. `tab` is spread into the page's tabs, and
 * is there only once there's an update; `body` is what it shows.
 */
export function useUpdatesTab(state: DocqetState, at: PeekAt) {
  const { items } = useUpdates();
  const ref = peekRef(at);
  const doc = HOLDS.includes(at.kind) ? docOf(state, at.kind, at.id) : undefined;
  const refs = new Set([ref]);
  if (doc && "capabilities" in doc) for (const id of doc.capabilities as string[]) refs.add(`capability:${id}`);
  /* An area's features each have updates of their own. */
  if (at.kind === "area") for (const f of state.features) if (f.area === at.id) refs.add(`feature:${f.id}`);
  const updates = (items ?? []).filter((u) => u.docs.some((d) => refs.has(d)));
  const tab: TabDef[] = updates.length ? [{ id: UPDATES_TAB, label: "Updates", count: updates.length }] : [];
  const body = (
    <Section
      title="Updates"
      aside={<StabilityMark level="prototype" feature="Updates" />}
      note={`What users have been told about it${doc ? " and its capabilities" : ""}, newest first, with what’s waiting to be told.`}
    >
      <UpdatesListing state={state} updates={updates} about={ref} />
    </Section>
  );
  return { tab, body };
}
