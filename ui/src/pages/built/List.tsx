// docqet:implements capability:how-its-built component:built-page
import Box from "@mui/material/Box";
import { plural } from "../../components/names";
import { Excerpt } from "../../components/markdown/Markdown";
import { VERDICT_NAMES } from "../../components/risk/RiskScore";
import { VERDICT_COLOR } from "../../components/risk/RiskList";
import { docHref } from "../../routes";
import { VERDICTS, type DocqetState, type TechnicalDoc, type TechnicalKind, type Verdict } from "../../state";
import { DocLink, Num, byName, whereSx } from "../../components/indexParts";
import { Listing, type ListColumn } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { OpenCell, RiskCell } from "../../components/list/cells";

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
  const unusedLabel = kind === "component" ? "Relied on by nothing" : "Applies to nothing";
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
          label={unusedLabel}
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
        search={(d) => `${d.name} ${d.id} ${d.description}`}
        filters={[
          {
            id: "risk",
            label: "Worst gap",
            values: [...VERDICTS, "none"],
            name: (v) => (v === "none" ? "No rated gaps" : VERDICT_NAMES[v as Verdict].name),
            of: (d: TechnicalDoc) => d.risk.verdict ?? "none",
          },
          {
            id: "used",
            label: kind === "component" ? "Relied on" : "Applies",
            values: ["yes", "no"],
            name: (v) => (v === "yes" ? (kind === "component" ? "By something" : "To something") : unusedLabel),
            of: (d: TechnicalDoc) => (d.capabilities.length ? "yes" : "no"),
          },
          ...(kind === "mechanism"
            ? [
                {
                  id: "applies",
                  label: "Across",
                  values: ["product", "project"],
                  name: (v: string) => (v === "product" ? "Its product" : "Its project"),
                  of: (d: TechnicalDoc) => d.applies,
                },
              ]
            : []),
        ]}
        orders={[
          { id: "risk", name: "Worst gap", note: "Worst gap first.", sort: byGaps },
          { id: "name", name: "Name", note: "By name.", sort: byName },
        ]}
        columns={columns(kind)}
        empty={`No ${one}s are written down yet.`}
      />
    </ListPage>
  );
}

/* Worst gap first, then most gaps, then by name. */
const risk = (d: TechnicalDoc) => d.risk.score ?? -1;
const byGaps = (a: TechnicalDoc, b: TechnicalDoc) => risk(b) - risk(a) || b.gaps.length - a.gaps.length || a.name.localeCompare(b.name);

/* A phone leaves out the counts of tradeoffs and outcomes. */
function columns(kind: TechnicalKind): ListColumn<TechnicalDoc>[] {
  return [
    {
      id: "name",
      head: kind === "component" ? "Component" : "Mechanism",
      term: kind,
      width: "40%",
      cell: (d) => (
        <>
          <DocLink kind={kind} id={d.id} name={d.name} />
          <Box sx={{ mt: "2px", color: "text.secondary", fontSize: 12.5 }}>
            <Excerpt text={d.description} lines={1} />
          </Box>
        </>
      ),
    },
    {
      id: "relied",
      head: kind === "component" ? "Relied on by" : "Applies to",
      cell: (d) => (
        <Box component="span" sx={{ whiteSpace: "nowrap" }}>
          {plural(d.capabilities.length, "capability", "capabilities")}
          {kind === "mechanism" ? (
            <Box component="span" sx={{ ...whereSx, display: "block" }}>
              {d.applies === "product" ? "Across its product" : "Across its project"}
            </Box>
          ) : null}
        </Box>
      ),
    },
    { id: "risk", head: "Risk", term: "risk", cell: (d) => <RiskCell risk={d.risk} of={d.name} /> },
    {
      id: "gaps",
      head: "Technical gaps",
      term: "technical-gap",
      cell: (d) => <OpenCell gaps={d.gaps.length} decisions={d.decisions.length} kind="technical-gap" />,
    },
    { id: "tradeoffs", head: "Tradeoffs", term: "tradeoff", align: "right", wide: true, cell: (d) => <Num n={d.tradeoffs.length} /> },
    { id: "outcomes", head: "Outcomes met", align: "right", wide: true, cell: (d) => <Num n={d.meets.length} /> },
  ];
}
