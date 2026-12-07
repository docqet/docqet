// docqet:implements capability:view-mechanisms capability:view-components component:built-page
import { plural } from "../../components/names";
import { VERDICT_NAMES } from "../../components/risk/RiskScore";
import { VERDICT_COLOR } from "../../components/risk/RiskList";
import { TECHNICAL_ORDERS, byGaps, technicalColumns, technicalFilters, technicalText, unusedLabel } from "../../components/Technical";
import { docHref } from "../../routes";
import { VERDICTS, type DocqetState, type TechnicalKind } from "../../state";
import { Listing } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";

/*
 * How the software is meant to be built, a page for each kind: its
 * mechanisms, which work across a whole project or product, or its
 * components, each one part of the code. A table, read to compare where the
 * risk is: each row says what it is, what relies on it, the risk across its
 * technical gaps in a column of its own, how many gaps and open decisions
 * it has, and how many tradeoffs and expected outcomes. The one with the
 * worst gap comes first.
 */
export default function TechnicalListPage({ state, kind }: { state: DocqetState; kind: TechnicalKind }) {
  const docs = kind === "component" ? state.components : state.mechanisms;
  const title = kind === "component" ? "Components" : "Mechanisms";
  const one = kind === "component" ? "component" : "mechanism";
  const riskiest = [...docs].filter((d) => d.risk.score !== null).sort(byGaps)[0] ?? null;
  const unused = docs.filter((d) => !d.capabilities.length).length;
  return (
    <ListPage
      title={title}
      lede={
        kind === "component"
          ? "How is it meant to be built? Each component is one part of the code, and what relies on it. Worst gap first."
          : "How is it meant to be built? Each mechanism works across a whole project or product, and applies to every capability there. Worst gap first."
      }
      cards={[
        <SpreadStat
          key="spread"
          label={title}
          term={kind}
          value={docs.length}
          parts={[
            ...VERDICTS.map((v) => ({
              key: v,
              name: `worst gap ${VERDICT_NAMES[v].name.toLowerCase()}`,
              n: docs.filter((d) => d.risk.verdict === v).length,
              color: VERDICT_COLOR[v],
              href: listHref(undefined, { risk: v }),
            })),
            {
              key: "none",
              name: "no rated gaps",
              n: docs.filter((d) => !d.risk.verdict).length,
              color: "divider",
              href: listHref(undefined, { risk: "none" }),
            },
          ]}
          none={`No ${one}s written down yet`}
        />,
        <FirstStat
          key="first"
          label="Riskiest"
          term="risk"
          name={riskiest?.name ?? null}
          note={
            riskiest
              ? `${plural(riskiest.gaps.length, "technical gap", "technical gaps")}${riskiest.risk.verdict ? `, worst ${VERDICT_NAMES[riskiest.risk.verdict].name.toLowerCase()}` : ""}`
              : undefined
          }
          href={riskiest ? docHref(kind, riskiest.id) : undefined}
          none={{ value: "None", note: `No ${one} has a rated gap` }}
        />,
        <CountStat
          key="count"
          label={unusedLabel(kind)}
          n={unused}
          note={kind === "component" ? "Components no capability relies on" : "Mechanisms whose project or product has no capability showing"}
          none={kind === "component" ? "A capability relies on every component" : "Every mechanism applies to something"}
          href={listHref(undefined, { used: "no" })}
        />,
      ]}
    >
      <Listing
        rows={docs}
        rowKey={(d) => d.id}
        href={(d) => docHref(kind, d.id)}
        of={{ one, many: `${one}s` }}
        term={kind}
        search={technicalText}
        filters={technicalFilters(kind)}
        orders={TECHNICAL_ORDERS}
        columns={technicalColumns(kind)}
        empty={`No ${one}s are written down yet.`}
      />
    </ListPage>
  );
}
