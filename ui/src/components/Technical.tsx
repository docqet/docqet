import { type ReactNode } from "react";
import Box from "@mui/material/Box";
import { Excerpt, linkButtonSx } from "./markdown/Markdown";
import { KindIcon, NameLink, Num, byName, whereSx } from "./indexParts";
import { Listing, type ListColumn, type ListFilter, type ListGroup, type ListOrder } from "./list/Listing";
import { OpenCell, RiskCell } from "./list/cells";
import { VERDICT_NAMES } from "./risk/RiskScore";
import { docHref } from "../routes";
import { VERDICTS, pageHref, type RuleStanding, type TechnicalDoc, type TechnicalKind, type Verdict } from "../state";
import { heldFilter, heldOrder } from "./doc/held";
import { TECHNICAL_NAMES, plural } from "./names";

/*
 * A link to a mechanism's or component's page: in this tab on a detail page,
 * or a new one from the side panel: its icon, then its name, as a link.
 */
export function TechnicalLink({ doc, newTab = false, children }: { doc: TechnicalDoc; newTab?: boolean; children?: ReactNode }) {
  return (
    <Box
      component="a"
      href={pageHref({ kind: doc.kind, id: doc.id })}
      {...(newTab ? { target: "_blank", rel: "noopener" } : {})}
      sx={[linkButtonSx, { display: "inline-flex", alignItems: "center", gap: 0.5 }]}
    >
      {children ?? (
        <>
          {TECHNICAL_NAMES[doc.kind].icon}
          {doc.name}
        </>
      )}
    </Box>
  );
}

/* What a mechanism or component isn't used by, in words. */
export const unusedLabel = (kind: TechnicalKind) => (kind === "component" ? "Relied on by nothing" : "Applies to nothing");

/*
 * Mechanisms or components as a table, the same on their own page and on a
 * doc page's tab, read to compare where the risk is: each row says what it
 * is, what relies on it, the risk across its technical gaps in a column of
 * its own, how many gaps and open decisions it has, and how many tradeoffs
 * and expected outcomes. A phone leaves out the counts of tradeoffs and
 * outcomes.
 */
export function technicalColumns(kind: TechnicalKind): ListColumn<TechnicalDoc>[] {
  return [
    {
      id: "name",
      head: kind === "component" ? "Component" : "Mechanism",
      term: kind,
      width: "40%",
      cell: (d) => (
        <NameLink href={docHref(kind, d.id)} mark={<KindIcon kind={kind} size={20} />} name={d.name} note={<Excerpt text={d.description} lines={1} />} />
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
      term: "product-or-technical/technical",
      cell: (d) => <OpenCell gaps={d.gaps.length} decisions={d.decisions.length} kind="technical-gap" />,
    },
    { id: "tradeoffs", head: "Tradeoffs", term: "tradeoff", align: "right", wide: true, cell: (d) => <Num n={d.tradeoffs.length} /> },
    { id: "outcomes", head: "Outcomes met", align: "right", wide: true, cell: (d) => <Num n={d.meets.length} /> },
  ];
}

/* What a search of mechanisms or components matches. */
export const technicalText = (d: TechnicalDoc) => `${d.name} ${d.id} ${d.description}`;

/* Filtering by the worst gap, by whether anything uses it, and, for mechanisms, by what they apply across. */
export function technicalFilters(kind: TechnicalKind): ListFilter<TechnicalDoc>[] {
  return [
    {
      id: "risk",
      label: "Worst gap",
      values: [...VERDICTS, "none"],
      name: (v) => (v === "none" ? "No rated gaps" : VERDICT_NAMES[v as Verdict].name),
      of: (d) => d.risk.verdict ?? "none",
    },
    {
      id: "used",
      label: kind === "component" ? "Relied on" : "Applies",
      values: ["yes", "no"],
      name: (v) => (v === "yes" ? (kind === "component" ? "By something" : "To something") : unusedLabel(kind)),
      of: (d) => (d.capabilities.length ? "yes" : "no"),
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
  ];
}

/* Worst gap first, then most gaps, then by name. */
const risk = (d: TechnicalDoc) => d.risk.score ?? -1;
export const byGaps = (a: TechnicalDoc, b: TechnicalDoc) => risk(b) - risk(a) || b.gaps.length - a.gaps.length || a.name.localeCompare(b.name);

/* Ordering by the worst gap, or by name. */
export const TECHNICAL_ORDERS: ListOrder<TechnicalDoc, ListGroup<TechnicalDoc>>[] = [
  { id: "risk", name: "Worst gap", note: "Worst gap first.", sort: byGaps },
  { id: "name", name: "Name", note: "By name.", sort: byName },
];

/*
 * Mechanisms or components on a doc page's tab, as on their own page, with
 * any `extra` columns after the name, such as how each holds to the rule
 * whose page it's on. The tab's section says what they are, so the list has
 * no title of its own.
 */
export function TechnicalList({
  kind,
  docs,
  extra = [],
  held,
  empty,
}: {
  kind: TechnicalKind;
  docs: TechnicalDoc[];
  extra?: ListColumn<TechnicalDoc>[];
  held?: (d: TechnicalDoc) => RuleStanding | undefined;
  empty: string;
}) {
  const [name, ...rest] = technicalColumns(kind);
  const one = kind === "component" ? "component" : "mechanism";
  return (
    <Listing
      rows={docs}
      rowKey={(d) => d.id}
      href={(d) => docHref(kind, d.id)}
      of={{ one, many: `${one}s` }}
      title={null}
      search={technicalText}
      filters={[...(held ? [heldFilter(held)] : []), ...technicalFilters(kind)]}
      orders={held ? [heldOrder(held, byName), ...TECHNICAL_ORDERS] : TECHNICAL_ORDERS}
      columns={[name, ...extra, ...rest]}
      empty={empty}
    />
  );
}
