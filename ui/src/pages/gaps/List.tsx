// docqet:implements capability:view-gaps component:gaps-page
import { LeftLabel } from "../../components/left/LeftMark";
import { VERDICT_NAMES } from "../../components/risk/RiskScore";
import { RISK_FILTERS, gapOrders, gapRows, riskColumns, riskParts } from "../../components/risk/RiskList";
import { Listing } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { plural } from "../../components/names";
import { sectionHref } from "../../routes";
import { type DocqetState } from "../../state";

/*
 * Every gap still open, through the scope: a table, read to compare their
 * risk, to search, filter and order.
 * Which to close first is what Steps says. Product and technical gaps are
 * both here, told apart by the kind filter.
 */
export default function GapsPage({ state }: { state: DocqetState }) {
  const rows = gapRows(state, state.gaps);
  const riskiest = rows.find((r) => r.risk) ?? null;
  const unmet = rows.filter((r) => r.unmet).length;
  const of = { one: "gap", many: "gaps", eyebrow: "What's at stake in this gap" };
  return (
    <ListPage
      title="Gaps"
      lede={
        <>
          Everything written down as missing, product or technical, riskiest first: what&rsquo;s at stake in leaving each open, and what it&rsquo;s on. Which to
          close first is under the overview&rsquo;s <a href={`${sectionHref("overview")}#steps`}>Steps</a>; what&rsquo;s still to decide is under{" "}
          <a href={sectionHref("decisions")}>Decisions</a>.
        </>
      }
      cards={[
        <SpreadStat
          key="spread"
          label={
            <LeftLabel kind="product-gap" term="gap" size={13} hoverOnly>
              Gaps
            </LeftLabel>
          }
          value={rows.length}
          parts={riskParts(rows)}
          none="Nothing written down to close"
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
          none={{ value: "None", note: "No gap carries any risk" }}
        />,
        <CountStat
          key="count"
          label="Leaves an outcome unmet"
          n={unmet}
          note="Gaps affecting an outcome a capability's level expects, so it earns less maturity"
          none="No gap leaves an expected outcome unmet"
          href={listHref(undefined, { unmet: "unmet" })}
        />,
      ]}
    >
      <Listing
        rows={rows}
        rowKey={(r) => r.key}
        href={(r) => r.href}
        of={of}
        search={(r) => r.text}
        filters={RISK_FILTERS}
        orders={gapOrders(state)}
        columns={riskColumns(state, of)}
        empty="No gaps written down."
      />
    </ListPage>
  );
}
