// docqet:implements capability:open-gaps component:gaps-page
import { LeftLabel, gapKind } from "../../components/left/LeftMark";
import { plainText } from "../../components/markdown/Markdown";
import { RiskScore } from "../../components/risk/RiskScore";
import { GapInitiatives } from "../../components/risk/GapRows";
import { RiskList, RiskSpread, byRisk, type RiskRow } from "../../components/risk/RiskList";
import { PageHeader, Stat, View } from "../../components/shell/layout";
import { summed } from "../../model";
import { docHref, sectionHref, sideOf, sidedTitle, type Route } from "../../routes";
import { find, subjectOf, technicalDoc, type Doc, type DocqetState, type Gap, type RiskAcross } from "../../state";

/*
 * Every gap still open, through the lenses, as one table to search, filter
 * and order, each scored where it scores highest. Which to close first is
 * what Steps says. The side nav opens it on one side, product or technical,
 * as its kind filter, and the title and figure follow that side.
 */
export default function GapsPage({ state, route }: { state: DocqetState; route: Route }) {
  const rows = rowsOf(state);
  const side = sideOf(route);
  const showing = side ? rows.filter((r) => r.kind === side) : rows;
  const title = sidedTitle(side, "gaps");
  return (
    <View title={title} wide>
      <PageHeader
        title={title}
        lede={
          <>
            Everything written down as missing, riskiest first: what&rsquo;s at stake in leaving each open, and what it&rsquo;s on. Which to close first is
            under <a href={sectionHref("steps")}>Steps</a>; what&rsquo;s still to decide is under{" "}
            <a href={sectionHref("decisions", { kind: side })}>{sidedTitle(side, "decisions")}</a>.
          </>
        }
        stats={
          <Stat
            wide
            label={
              <LeftLabel kind={side === "technical" ? "technical-gap" : "product-gap"} term="gap" size={13} hoverOnly>
                {title}
              </LeftLabel>
            }
            value={showing.length || "None"}
            note={showing.length ? <RiskSpread rows={showing} /> : "Nothing written down to close"}
          />
        }
      />
      <RiskList
        state={state}
        rows={rows}
        of={{ one: "gap", many: "gaps", eyebrow: "What's at stake in this gap" }}
        groupFigure={(rows) => <RiskScore risk={acrossRows(state, rows)} of="this group" />}
      />
    </View>
  );
}

/* Every gap showing as a row, riskiest first, scored where it scores highest. */
function rowsOf(state: DocqetState): RiskRow[] {
  return state.gaps
    .map((gap): RiskRow => {
      const on = gap.risk.on[0] ?? null;
      const subject = subjectOf(gap);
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
        kind: gapKind(gap) === "technical-gap" ? "technical" : "product",
        subject,
        name: gap.name,
        href: docHref("gap", gap.id),
        tip: plainText(gap.description),
        text: `${gap.name} ${gap.id} ${plainText(gap.description)} ${subjectName(state, subject)}`,
        aside: <GapInitiatives state={state} gap={gap} />,
      };
    })
    .sort(byRisk);
}

/* The name of what a gap is on, or its ID where it isn't showing. */
function subjectName(state: DocqetState, { type, id }: { type: string; id: string }): string {
  const doc: Doc | undefined =
    type === "mechanism" || type === "component"
      ? technicalDoc(state, `${type}:${id}`)
      : find<Doc>(type === "area" ? state.areas : type === "feature" ? state.features : state.capabilities, id);
  return doc?.name ?? id;
}

/* What's at stake across some rows' gaps, as a group's figure: their scores, riskiest first, the highest, and how many fall in each verdict. */
function acrossRows(state: DocqetState, rows: RiskRow[]): RiskAcross<Gap> {
  const byId = new Map(state.gaps.map((g) => [g.id, g]));
  return summed(
    rows.flatMap((r) => (r.risk && r.verdict !== "unrated" ? [{ item: byId.get(r.key)!, risk: r.risk, on: r.on, score: r.score, verdict: r.verdict }] : [])),
  );
}
