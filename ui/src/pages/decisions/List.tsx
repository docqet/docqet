// docqet:implements capability:view-decisions component:decisions-page
import { LeftLabel } from "../../components/left/LeftMark";
import { VERDICT_NAMES } from "../../components/risk/RiskScore";
import { RISK_FILTERS, decisionItem, decisionRows, riskOrders, riskParts } from "../../components/risk/RiskList";
import { Listing } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { plural } from "../../components/names";
import { sectionHref } from "../../routes";
import { type DocqetState } from "../../state";

/*
 * Decisions: every question about what's intended that nobody has answered
 * yet, as a list, since each is read for its question and answered, ordered
 * and filtered by the risk each carries while it's open, as gaps are on the
 * Gaps page. An answered decision is deleted, written as whatever it
 * became, so it isn't here. Each opens its own page. Tradeoffs, chosen
 * rather than open, are on the Tradeoffs page. Product and technical
 * decisions are both here, told apart by the kind filter.
 */
export default function DecisionsPage({ state }: { state: DocqetState }) {
  const open = decisionRows(state, state.decisions);
  const riskiest = open.find((r) => r.risk) ?? null;
  const unrated = open.filter((r) => r.verdict === "unrated").length;
  return (
    <ListPage
      title="Decisions"
      lede={
        <>
          What&rsquo;s still to decide, product or technical, riskiest first: questions about what&rsquo;s intended that nobody has answered yet, and what each
          answer could change. What would make it more ready is under the overview&rsquo;s <a href={`${sectionHref("overview")}#steps`}>Steps</a>; what&rsquo;s
          missing, under <a href={sectionHref("gaps")}>Gaps</a>.
        </>
      }
      cards={[
        <SpreadStat
          key="spread"
          label={
            <LeftLabel kind="decision" size={13} hoverOnly>
              Decisions
            </LeftLabel>
          }
          value={open.length}
          parts={riskParts(open)}
          none="Nothing waiting on an answer"
        />,
        <FirstStat
          key="first"
          label="Riskiest"
          term="risk"
          name={riskiest?.name ?? null}
          note={
            riskiest && riskiest.verdict !== "unrated"
              ? `${VERDICT_NAMES[riskiest.verdict].name} · on ${riskiest.started ? plural(riskiest.started, "started capability", "started capabilities") : "nothing started"}`
              : undefined
          }
          href={riskiest?.href}
          none={{ value: "None rated", note: "No open decision is rated yet" }}
          quiet
        />,
        <CountStat
          key="count"
          label="Not rated"
          n={unrated}
          note="Open decisions with no impact, likelihood or reach yet, so their risk can't be worked out"
          none="Every open decision is rated"
          href={listHref(undefined, { verdict: "unrated" })}
        />,
      ]}
    >
      <Listing
        rows={open}
        rowKey={(r) => r.key}
        href={(r) => r.href}
        of={{ one: "open decision", many: "open decisions" }}
        term="open-decision"
        search={(r) => r.text}
        filters={RISK_FILTERS}
        orders={riskOrders(state)}
        item={decisionItem(state)}
        leadWidth={58}
        empty="No open decisions written down."
      />
    </ListPage>
  );
}
