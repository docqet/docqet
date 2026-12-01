// docqet:implements capability:open-decisions component:decisions-page
import { useEffect } from "react";
import { LeftLabel } from "../../components/left/LeftMark";
import { plainText } from "../../components/markdown/Markdown";
import { RiskList, RiskSpread, byRisk, type RiskRow } from "../../components/risk/RiskList";
import { decisionHref } from "../../components/Fields";
import { navigate, param, sectionHref, sideOf, sidedTitle, type Route } from "../../routes";
import { PageHeader, Stat, View } from "../../components/shell/layout";
import { decisionKey, heldDecisions, type Capability, type DocqetState } from "../../state";

/*
 * Decisions: every question about what's intended that nobody has answered
 * yet, as one table to search, filter and order by the risk each carries
 * while it's open, as gaps are on the Gaps page. An answered decision is
 * deleted, written as whatever it became, so it isn't here. Each opens its
 * own page. Tradeoffs, chosen rather than open, are on the Tradeoffs page.
 * The side nav opens it on one side, product or technical, as its kind
 * filter, and the title and figure follow that side.
 */
export default function DecisionsPage({ state, route }: { state: DocqetState; route: Route }) {
  /* An older address, Decided's, becomes this page's in place, so its filters link here. Its tabs are gone. */
  useEffect(() => {
    if (param("view") !== "decided") return;
    const params = new URLSearchParams(window.location.search);
    params.set("view", "decisions");
    params.delete("tab");
    navigate(`?${params}`, true);
  }, []);
  const open = decisionRows(state);
  const side = sideOf(route);
  const showing = side ? open.filter((r) => r.kind === side) : open;
  const title = sidedTitle(side, "decisions");
  return (
    <View title={title} wide>
      <PageHeader
        title={title}
        lede={
          <>
            What&rsquo;s still to decide, riskiest first: questions about what&rsquo;s intended that nobody has answered yet, and what each answer could change.
            What would make it more ready is under <a href={sectionHref("steps")}>Steps</a>.
          </>
        }
        stats={
          <Stat
            wide
            label={
              <LeftLabel kind="decision" size={13} hoverOnly>
                {title}
              </LeftLabel>
            }
            value={showing.length || "None"}
            note={showing.length ? <RiskSpread rows={showing} /> : "Nothing waiting on an answer"}
          />
        }
      />
      <RiskList state={state} rows={open} of={{ one: "decision", many: "open decisions", eyebrow: "What its answer could change" }} />
    </View>
  );
}

/*
 * Every open decision showing as a row, riskiest first: a rated one scored
 * where it scores highest, as the server gave it, and one that isn't rated
 * last. Each links to its own page.
 */
function decisionRows(state: DocqetState): RiskRow[] {
  return heldDecisions(state)
    .map((held): RiskRow => {
      const { decision: d, on: holder } = held;
      const { kind, doc } = holder;
      const rated = d.risk && d.impact && d.likelihood && d.reach ? d.risk : null;
      const on = rated?.on[0] ?? null;
      return {
        key: decisionKey(held),
        risk: rated,
        on,
        score: rated?.score ?? -1,
        verdict: rated?.verdict ?? "unrated",
        impact: (rated && d.impact) || "unrated",
        likelihood: (rated && d.likelihood) || "unrated",
        reach: (rated && d.reach) || "unrated",
        level: on?.capability.stability ?? (kind === "capability" ? (doc as Capability).stability : null),
        claim: on?.claim ?? false,
        kind: kind === "mechanism" || kind === "component" ? "technical" : "product",
        subject: { type: kind, id: doc.id },
        name: d.topic ?? plainText(d.question),
        detail: d.topic ? plainText(d.question) : undefined,
        href: decisionHref(held),
        tip: plainText(d.question),
        text: `${d.topic ?? ""} ${plainText(d.question)} ${doc.name} ${doc.id}`,
      };
    })
    .sort(byRisk);
}
