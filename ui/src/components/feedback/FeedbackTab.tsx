// docqet:implements capability:view-feedback
import { peekRef, type PeekAt } from "../../routes";
import type { DocqetState } from "../../state";
import { Section, type TabDef } from "../shell/layout";
import { StabilityMark } from "../stability/StabilityMark";
import { useFeedback } from "./data";
import { FeedbackListing } from "./FeedbackListing";

export const FEEDBACK_TAB = "feedback";

const HAS_READINESS: PeekAt["kind"][] = ["capability", "feature", "area", "persona", "problem", "initiative"];

/*
 * A doc page's Feedback tab: what users and the team say about the doc. `tab` is spread
 * into the page's tabs, and is there only once something's been said;
 * `body` is what it shows.
 */
export function useFeedbackTab(state: DocqetState, at: PeekAt) {
  const { items, entries } = useFeedback();
  const ref = peekRef(at);
  const said = (items ?? []).filter((f) => f.docs.includes(ref));
  const tab: TabDef[] = said.length ? [{ id: FEEDBACK_TAB, label: "Feedback", count: said.filter((f) => !f.closed).length }] : [];
  const body = (
    <Section
      title="Feedback"
      aside={<StabilityMark level="prototype" feature="Feedback" />}
      note={`What users and the team say about it, newest first.${HAS_READINESS.includes(at.kind) ? " None of it changes how ready this is until someone writes it down as a doc." : ""}`}
    >
      <FeedbackListing state={state} entries={entries.filter((e) => e.items.some((f) => f.docs.includes(ref)))} about={ref} />
    </Section>
  );
  return { tab, body };
}
