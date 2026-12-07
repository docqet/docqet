// docqet:implements capability:view-tradeoffs component:tradeoffs-page
import { LeftLabel } from "../../components/left/LeftMark";
import { STRUCTURE_KINDS, STRUCTURE_NAMES, StructureHead, byStructure, capabilitiesOn } from "../../components/structure";
import { TRADEOFF_FILTERS, TRADEOFF_LEAD, tradeoffItem, tradeoffText } from "../../components/Tradeoffs";
import { tradeoffHref } from "../../components/Fields";
import { SubjectLink } from "../../components/SubjectLink";
import { Listing, type ListGroup, type ListOrder } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { SIDES, SIDE_NAMES, docHref, sectionHref, type DocKind } from "../../routes";
import { byOn, docOf, type DocqetState, type Tradeoff } from "../../state";

/*
 * Every tradeoff showing: what was chosen on purpose, each with its
 * drawback, none of it left to do, so none of it carries risk. A list,
 * since each is read for what was chosen and what it gave up: by what each
 * is on, to search, narrow by kind, by whether an open decision has
 * reopened it and by whether its benefit is written down, and group by kind
 * or by the area, feature, initiative or persona it's for. All of it is in
 * the address. Product and technical tradeoffs are both here, told apart
 * by the kind filter.
 */
export default function TradeoffsPage({ state }: { state: DocqetState }) {
  const all = state.tradeoffs;
  const reopened = all.filter((t) => t.decisions.length).length;
  const noBenefit = all.filter((t) => !t.benefit).length;
  const most = [...byOn(all)].sort((a, b) => b.items.length - a.items.length)[0];
  const mostDoc = most ? docOf(state, most.type, most.id) : undefined;
  return (
    <ListPage
      title="Tradeoffs"
      lede={
        <>
          What was chosen on purpose, product or technical, and what each gave up for it: none of it left to do, so none of it carries risk. What&rsquo;s
          missing is under <a href={sectionHref("gaps")}>Gaps</a>; what&rsquo;s still to decide, under <a href={sectionHref("decisions")}>Decisions</a>.
        </>
      }
      cards={[
        <SpreadStat
          key="spread"
          label={
            <LeftLabel kind="tradeoff" size={13} hoverOnly>
              Tradeoffs
            </LeftLabel>
          }
          value={all.length}
          parts={[
            { key: "settled", name: "settled", n: all.length - reopened, color: "text.disabled", href: listHref(undefined, { standing: "settled" }) },
            { key: "reopened", name: "reopened by an open decision", n: reopened, color: "decision.main", href: listHref(undefined, { standing: "reopened" }) },
          ]}
          none="Nothing chosen on purpose written down"
        />,
        <FirstStat
          key="first"
          label="Most traded on"
          term="tradeoff"
          name={most && mostDoc ? mostDoc.name : null}
          note={most ? `${most.items.length} ${most.items.length === 1 ? "tradeoff" : "tradeoffs"} on it` : undefined}
          href={most && mostDoc ? docHref(most.type as DocKind, most.id) : undefined}
          none={{ value: "None", note: "No tradeoffs written down" }}
          quiet
        />,
        <CountStat
          key="count"
          label="No benefit written"
          n={noBenefit}
          note="Tradeoffs that say what they give up but not what they're for"
          none="Every tradeoff says what it's for"
          href={listHref(undefined, { benefit: "missing" })}
        />,
      ]}
    >
      <Listing
        rows={state.tradeoffs}
        rowKey={(t) => t.id}
        href={tradeoffHref}
        of={{ one: "tradeoff", many: "tradeoffs" }}
        term="tradeoff"
        search={tradeoffText(state)}
        filters={TRADEOFF_FILTERS}
        orders={orders(state)}
        item={tradeoffItem(state)}
        leadWidth={TRADEOFF_LEAD}
        empty="No tradeoffs written down."
      />
    </ListPage>
  );
}

/* How rows can be ordered: by what they're on, the usual way, by kind, or by the area, feature, initiative or persona they're for. */
function orders(state: DocqetState): ListOrder<Tradeoff, ListGroup<Tradeoff>>[] {
  return [
    {
      id: "subject",
      name: "What it's on",
      note: "By what each is on. One on several shows under each. Open one to see its drawback beside its benefit.",
      groups: (rows) =>
        byOn(rows).map((g) => ({
          key: `${g.type}:${g.id}`,
          head: <SubjectLink state={state} type={g.type} id={g.id} withLevel />,
          rows: g.items,
          here: `${g.type}:${g.id}`,
        })),
    },
    {
      id: "kind",
      name: "Kind",
      note: "By kind: product ones on areas, features and capabilities, technical ones on mechanisms and components.",
      groups: (rows) => SIDES.flatMap((k) => (rows.some((t) => t.kind === k) ? [{ key: k, head: SIDE_NAMES[k], rows: rows.filter((t) => t.kind === k) }] : [])),
    },
    ...STRUCTURE_KINDS.map((kind): ListOrder<Tradeoff, ListGroup<Tradeoff>> => ({
      id: kind,
      name: STRUCTURE_NAMES[kind].one,
      section: "What it's for",
      note: `By the ${STRUCTURE_NAMES[kind].one.toLowerCase()} they're for. One that's for several shows in each.`,
      groups: (rows) =>
        byStructure(state, rows, (t) => capabilitiesOn(state, t.on), kind).map((g) => ({
          key: g.id ?? "none",
          head: <StructureHead kind={kind} group={g} />,
          rows: g.items,
        })),
    })),
  ];
}
