// docqet:implements capability:open-decisions component:decisions-page
import { useEffect } from "react";
import { LeftLabel } from "../../components/left/LeftMark";
import { plainText } from "../../components/markdown/Markdown";
import { RiskList, RiskSpread, byRisk, type RiskRow } from "../../components/risk/RiskList";
import { STEPS_TAB } from "../../components/steps/Steps";
import { docHref, navigate, param, sectionHref, type Route } from "../../routes";
import { PageHeader, Stat, View } from "../../components/shell/layout";
import { openDecisions, type Capability, type DecisionHolder, type DocqetState } from "../../state";

/*
 * Decisions: every question about what's intended that nobody has answered
 * yet, as one table to search, filter and order by the risk each carries
 * while it's open, as gaps are on the Gaps page. An answered decision is
 * deleted, written as whatever it became, so it isn't here. Tradeoffs are on
 * the pages of what they're on.
 */
export default function DecisionsPage({ state }: { state: DocqetState; route: Route }) {
  /* An older address, Decided's, becomes this page's in place, so its filters link here. Its tabs are gone. */
  useEffect(() => {
    if (param("view") !== "decided") return;
    const params = new URLSearchParams(window.location.search);
    params.set("view", "decisions");
    params.delete("tab");
    navigate(`?${params}`, true);
  }, []);
  const open = decisionRows(state);
  return (
    <View title="Decisions" wide>
      <PageHeader
        title="Decisions"
        lede={
          <>
            What&rsquo;s still to decide, riskiest first: questions about what&rsquo;s intended that nobody has answered yet, and what each answer could change.
            What would make it more ready is under <a href={sectionHref("steps")}>Steps</a>.
          </>
        }
        stats={
          <Stat
            wide
            label={<LeftLabel kind="decision" size={13} hoverOnly />}
            value={open.length || "None"}
            note={open.length ? <RiskSpread rows={open} /> : "Nothing waiting on an answer"}
          />
        }
      />
      <RiskList state={state} rows={open} of={{ one: "decision", many: "open decisions", eyebrow: "What its answer could change" }} />
    </View>
  );
}

/* Every doc that can hold decisions, with its kind. */
const holdersOf = (state: DocqetState): DecisionHolder[] => [
  ...state.areas.map((doc) => ({ kind: "area" as const, doc })),
  ...state.features.map((doc) => ({ kind: "feature" as const, doc })),
  ...state.capabilities.map((doc) => ({ kind: "capability" as const, doc })),
  ...state.mechanisms.map((doc) => ({ kind: "mechanism" as const, doc })),
  ...state.components.map((doc) => ({ kind: "component" as const, doc })),
];

/*
 * Every open decision showing as a row, riskiest first: a rated one scored
 * where it scores highest, as the server gave it, and one that isn't rated
 * last. Each links to where it's read in full, on the page of what it's on.
 */
function decisionRows(state: DocqetState): RiskRow[] {
  return holdersOf(state)
    .flatMap(({ kind, doc }) =>
      openDecisions(doc).map((d, i): RiskRow => {
        const rated = d.risk && d.impact && d.likelihood && d.reach ? d.risk : null;
        const on = rated?.on[0] ?? null;
        const technical = kind === "mechanism" || kind === "component";
        return {
          key: `${kind}:${doc.id}#${i}`,
          risk: rated,
          on,
          score: rated?.score ?? -1,
          verdict: rated?.verdict ?? "unrated",
          impact: (rated && d.impact) || "unrated",
          likelihood: (rated && d.likelihood) || "unrated",
          reach: (rated && d.reach) || "unrated",
          level: on?.capability.stability ?? (kind === "capability" ? (doc as Capability).stability : null),
          claim: on?.claim ?? false,
          kind: technical ? "technical" : "product",
          subject: { type: kind, id: doc.id },
          name: d.topic ?? plainText(d.question),
          detail: d.topic ? plainText(d.question) : undefined,
          href: docHref(kind, doc.id, technical ? "open" : STEPS_TAB),
          tip: plainText(d.question),
          text: `${d.topic ?? ""} ${plainText(d.question)} ${doc.name} ${doc.id}`,
        };
      }),
    )
    .sort(byRisk);
}
