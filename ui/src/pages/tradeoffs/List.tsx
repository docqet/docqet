// docqet:implements capability:choices component:tradeoffs-page
import Box from "@mui/material/Box";
import { LeftLabel } from "../../components/left/LeftMark";
import { Excerpt, plainText } from "../../components/markdown/Markdown";
import { kindSx } from "../../components/risk/GapRows";
import { STRUCTURE_KINDS, STRUCTURE_NAMES, StructureHead, byStructure, capabilitiesOn } from "../../components/structure";
import { tradeoffKind } from "../../components/TradeoffRows";
import { tradeoffHref } from "../../components/Fields";
import { OnLinks, SubjectLink } from "../../components/SubjectLink";
import { Listing, type ListGroup, type ListOrder } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { SIDES, SIDE_NAMES, docHref, sectionHref, sideOf, sidedTitle, type DocKind, type Route, type Side } from "../../routes";
import { byOn, docOf, type DocqetState, type Tradeoff } from "../../state";

/*
 * Every tradeoff showing: what was chosen on purpose, each with its
 * drawback, none of it left to do, so none of it carries risk. A list,
 * since each is read for what was chosen and what it gave up: by what each
 * is on, to search, narrow by kind, by whether an open decision has
 * reopened it and by whether its benefit is written down, and group by kind
 * or by the area, feature, initiative or persona it's for. All of it is in
 * the address. The side nav opens it on one side, as its kind filter, and
 * the title and cards follow that side.
 */
export default function TradeoffsPage({ state, route }: { state: DocqetState; route: Route }) {
  const side = sideOf(route);
  const all = side ? state.tradeoffs.filter((t) => t.kind === side) : state.tradeoffs;
  const reopened = all.filter((t) => t.decisions.length).length;
  const noBenefit = all.filter((t) => !t.benefit).length;
  const most = [...byOn(all)].sort((a, b) => b.items.length - a.items.length)[0];
  const mostDoc = most ? docOf(state, most.type, most.id) : undefined;
  const title = sidedTitle(side, "tradeoffs");
  return (
    <ListPage
      title={title}
      lede={
        <>
          What was chosen on purpose, and what each gave up for it: none of it left to do, so none of it carries risk. What&rsquo;s missing is under{" "}
          <a href={sectionHref("gaps", { kind: side })}>{sidedTitle(side, "gaps")}</a>; what&rsquo;s still to decide, under{" "}
          <a href={sectionHref("decisions", { kind: side })}>{sidedTitle(side, "decisions")}</a>.
        </>
      }
      cards={[
        <SpreadStat
          key="spread"
          label={
            <LeftLabel kind="tradeoff" size={13} hoverOnly>
              {title}
            </LeftLabel>
          }
          value={all.length}
          parts={[
            { key: "settled", name: "settled", n: all.length - reopened, color: "text.disabled", href: listHref(undefined, { standing: "settled" }) },
            { key: "reopened", name: "reopened by an open decision", n: reopened, color: "primary.main", href: listHref(undefined, { standing: "reopened" }) },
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
        search={(t) => textOf(state, t)}
        filters={[
          { id: "kind", label: "Kind", values: SIDES, name: (v) => SIDE_NAMES[v as Side], of: (t: Tradeoff) => t.kind },
          {
            id: "standing",
            label: "Standing",
            values: ["reopened", "settled"],
            name: (v) => (v === "reopened" ? "Reopened" : "Settled"),
            of: (t: Tradeoff) => (t.decisions.length ? "reopened" : "settled"),
          },
          {
            id: "benefit",
            label: "Benefit",
            values: ["written", "missing"],
            name: (v) => (v === "written" ? "Written down" : "Not written down"),
            of: (t: Tradeoff) => (t.benefit ? "written" : "missing"),
          },
        ]}
        orders={orders(state)}
        item={(t, at) => ({
          lead: (
            <Box component="span" sx={kindSx}>
              {tradeoffKind(t)}
            </Box>
          ),
          title: <Excerpt text={t.name} lines={{ xs: 3, sm: 1 }} />,
          tip: plainText(t.description),
          tags: t.decisions.length ? (
            <Box component="span" sx={{ fontSize: 11, fontWeight: 600, color: "primary.main" }}>
              Reopened
            </Box>
          ) : undefined,
          body: <Excerpt text={t.drawback} lines={2} />,
          meta: t.on.some((ref) => ref !== at.here) ? (
            <>
              {"On "}
              <OnLinks state={state} on={t.on.filter((ref) => ref !== at.here)} quiet />
            </>
          ) : undefined,
        })}
        leadWidth={84}
        empty="No tradeoffs written down."
      />
    </ListPage>
  );
}

/* What a search matches: what was chosen, what it says, its drawback and benefit, and what it's on. */
const textOf = (state: DocqetState, t: Tradeoff) => {
  const on = capabilitiesOn(state, t.on).map((c) => c.name);
  return [t.name, t.id, t.description, t.drawback, t.benefit ?? "", ...on].map(plainText).join(" ");
};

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
