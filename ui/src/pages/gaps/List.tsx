// docqet:implements capability:open-gaps component:gaps-page
import { LeftLabel } from "../../components/left/LeftMark";
import { plainText } from "../../components/markdown/Markdown";
import { RiskScore, VERDICT_NAMES } from "../../components/risk/RiskScore";
import { GapInitiatives } from "../../components/risk/GapRows";
import { RISK_FILTERS, byRisk, riskColumns, riskOrders, riskParts, type RiskRow } from "../../components/risk/RiskList";
import { Listing } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { summed } from "../../model";
import { docHref, sectionHref, sideOf, sidedTitle, type Route } from "../../routes";
import { docOf, onOf, type DocqetState, type Gap, type RiskAcross } from "../../state";

/*
 * Every gap still open, through the scope: a table, read to compare their
 * risk, each scored where it scores highest, to search, filter and order.
 * Which to close first is what Steps says. The side nav opens it on one
 * side, product or technical, as its kind filter, and the title and cards
 * follow that side.
 */
export default function GapsPage({ state, route }: { state: DocqetState; route: Route }) {
  const rows = rowsOf(state);
  const side = sideOf(route);
  const showing = side ? rows.filter((r) => r.kind === side) : rows;
  const title = sidedTitle(side, "gaps");
  const riskiest = showing.find((r) => r.risk) ?? null;
  const claims = showing.filter((r) => r.claim).length;
  const of = { one: "gap", many: "gaps", eyebrow: "What's at stake in this gap" };
  return (
    <ListPage
      title={title}
      lede={
        <>
          Everything written down as missing, riskiest first: what&rsquo;s at stake in leaving each open, and what it&rsquo;s on. Which to close first is under{" "}
          <a href={sectionHref("steps")}>Steps</a>; what&rsquo;s still to decide is under{" "}
          <a href={sectionHref("decisions", { kind: side })}>{sidedTitle(side, "decisions")}</a>.
        </>
      }
      cards={[
        <SpreadStat
          key="spread"
          label={
            <LeftLabel kind={side === "technical" ? "technical-gap" : "product-gap"} term="gap" size={13} hoverOnly>
              {title}
            </LeftLabel>
          }
          value={showing.length}
          parts={riskParts(showing)}
          none="Nothing written down to close"
        />,
        <FirstStat
          key="first"
          label="Riskiest"
          term="risk"
          name={riskiest?.name ?? null}
          note={
            riskiest && riskiest.verdict !== "unrated"
              ? `${VERDICT_NAMES[riskiest.verdict].name} · on ${riskiest.on?.capability.name ?? "nothing with a level"}`
              : undefined
          }
          href={riskiest?.href}
          none={{ value: "None", note: "No gap carries any risk" }}
        />,
        <CountStat
          key="count"
          label="Breaks a claim"
          n={claims}
          note="Gaps on a capability whose level claims what they leave out"
          none="No gap breaks what a level claims"
          href={listHref(undefined, { claim: "breaks" })}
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
        orders={riskOrders(state, (rows) => (
          <RiskScore risk={acrossRows(state, rows)} of="this group" />
        ))}
        columns={riskColumns(state, of)}
        empty="No gaps written down."
      />
    </ListPage>
  );
}

/* Every gap showing as a row, riskiest first, scored where it scores highest. */
function rowsOf(state: DocqetState): RiskRow[] {
  return state.gaps
    .map((gap): RiskRow => {
      const on = gap.risk.on[0] ?? null;
      return {
        key: gap.id,
        risk: gap.risk,
        on,
        score: gap.risk.score,
        verdict: gap.risk.verdict,
        impact: gap.impact,
        likelihood: gap.risk.likelihood,
        reach: gap.risk.reach,
        level: on?.capability.stability ?? null,
        claim: on?.claim ?? false,
        kind: gap.kind,
        subjects: gap.on,
        name: gap.name,
        href: docHref("gap", gap.id),
        tip: plainText(gap.description),
        text: `${gap.name} ${gap.id} ${plainText(gap.description)} ${onNames(state, gap)}`,
        aside: <GapInitiatives state={state} gap={gap} />,
      };
    })
    .sort(byRisk);
}

/* The names of what a gap is on, or their IDs where they aren't showing. */
const onNames = (state: DocqetState, gap: Gap) =>
  onOf(gap)
    .map(({ type, id }) => docOf(state, type, id)?.name ?? id)
    .join(" ");

/* What's at stake across some rows' gaps, as a group's figure: their scores, riskiest first, the highest, and how many fall in each verdict. */
function acrossRows(state: DocqetState, rows: RiskRow[]): RiskAcross<Gap> {
  const byId = new Map(state.gaps.map((g) => [g.id, g]));
  return summed(
    rows.flatMap((r) => (r.risk && r.verdict !== "unrated" ? [{ item: byId.get(r.key)!, risk: r.risk, on: r.on, score: r.score, verdict: r.verdict }] : [])),
  );
}
