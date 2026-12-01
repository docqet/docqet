// docqet:implements capability:open-decisions component:decisions-page
import { useEffect } from "react";
import { LeftLabel } from "../../components/left/LeftMark";
import { plainText } from "../../components/markdown/Markdown";
import { VERDICT_NAMES } from "../../components/risk/RiskScore";
import { ClaimTag, RISK_FILTERS, RiskLead, byRisk, riskOrders, riskParts, type RiskRow } from "../../components/risk/RiskList";
import { decisionHref } from "../../components/Fields";
import { OnLinks } from "../../components/SubjectLink";
import { Listing } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { navigate, param, sectionHref, sideOf, sidedTitle, type Route } from "../../routes";
import { docOf, find, onOf, type DocqetState } from "../../state";

/*
 * Decisions: every question about what's intended that nobody has answered
 * yet, as a list, since each is read for its question and answered, ordered
 * and filtered by the risk each carries while it's open, as gaps are on the
 * Gaps page. An answered decision is deleted, written as whatever it
 * became, so it isn't here. Each opens its own page. Tradeoffs, chosen
 * rather than open, are on the Tradeoffs page. The side nav opens it on one
 * side, product or technical, as its kind filter, and the title and cards
 * follow that side.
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
  const riskiest = showing.find((r) => r.risk) ?? null;
  const unrated = showing.filter((r) => r.verdict === "unrated").length;
  return (
    <ListPage
      title={title}
      lede={
        <>
          What&rsquo;s still to decide, riskiest first: questions about what&rsquo;s intended that nobody has answered yet, and what each answer could change.
          What would make it more ready is under <a href={sectionHref("steps")}>Steps</a>.
        </>
      }
      cards={[
        <SpreadStat
          key="spread"
          label={
            <LeftLabel kind="decision" size={13} hoverOnly>
              {title}
            </LeftLabel>
          }
          value={showing.length}
          parts={riskParts(showing)}
          none="Nothing waiting on an answer"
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
        item={(r, at) => ({
          lead: <RiskLead row={r} />,
          title: r.name,
          tip: r.tip,
          tags: r.claim ? <ClaimTag /> : undefined,
          body: r.detail,
          meta: (
            <>
              {r.kind === "technical" ? "Technical" : "Product"}
              {r.subjects.some((ref) => ref !== at.here) ? (
                <>
                  {" · on "}
                  <OnLinks state={state} on={r.subjects.filter((ref) => ref !== at.here)} quiet />
                </>
              ) : null}
            </>
          ),
        })}
        leadWidth={58}
        empty="No open decisions written down."
      />
    </ListPage>
  );
}

/*
 * Every open decision showing as a row, riskiest first: a rated one scored
 * where it scores highest, as the server gave it, and one that isn't rated
 * last, at the level of the first capability it's on, if any. Each links to
 * its own page.
 */
function decisionRows(state: DocqetState): RiskRow[] {
  return state.decisions
    .map((d): RiskRow => {
      const rated = d.risk && d.impact && d.likelihood && d.reach ? d.risk : null;
      const on = rated?.on[0] ?? null;
      const docs = onOf(d).flatMap(({ type, id }) => docOf(state, type, id) ?? []);
      const capability = onOf(d).flatMap(({ type, id }) => (type === "capability" ? (find(state.capabilities, id) ?? []) : []))[0];
      return {
        key: d.id,
        risk: rated,
        on,
        score: rated?.score ?? -1,
        verdict: rated?.verdict ?? "unrated",
        impact: (rated && d.impact) || "unrated",
        likelihood: (rated && d.likelihood) || "unrated",
        reach: (rated && d.reach) || "unrated",
        level: on?.capability.stability ?? capability?.stability ?? null,
        claim: on?.claim ?? false,
        kind: d.kind,
        subjects: d.on,
        name: d.name,
        detail: plainText(d.question),
        href: decisionHref(d),
        tip: plainText(d.question),
        text: `${d.name} ${d.id} ${plainText(d.question)} ${docs.map((doc) => `${doc.name} ${doc.id}`).join(" ")}`,
      };
    })
    .sort(byRisk);
}
