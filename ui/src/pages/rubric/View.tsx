// docqet:implements capability:view-the-rubric
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { Listing, type ListFilter, type ListGroup, type ListOrder } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { STABILITY, STABILITY_LEVEL_IDS, type StabilityLevelId } from "../../components/stability/stability";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { plural } from "../../components/names";
import { Empty, PageHeader, View } from "../../components/shell/layout";
import { GuidelineNote } from "../../components/rubric/RubricParts";
import {
  MET,
  MET_COLORS,
  MET_ORDER,
  OUTCOME_FIGURE,
  OUTCOME_LEAD,
  byRubric,
  leastMetOrder,
  levelOrder,
  metFilter,
  outcomeItem,
  outcomeRows,
  said,
  type Met,
  type OutcomeRow,
} from "../../components/rubric/OutcomeList";
import { docHref } from "../../routes";
import type { DocqetState } from "../../state";

/*
 * The stability rubric, as every list page is: each outcome it expects of a
 * capability, read for what it expects, so a list. By default they're under
 * their quality, each band opening the quality's page, in the rubric's
 * order. Each row shows the level that first expects it, as its lead, and
 * how many of the capabilities at that level meet it, as its figure. The
 * filters narrow it by quality, level and whether it's met, all in the
 * address, so `?level=alpha&quality=security` is a level's outcomes for a
 * quality.
 */
export default function RubricPage({ state }: { state: DocqetState }) {
  const rubric = state.rubric;
  const lede =
    "What does each stability level expect? Every outcome the rubric expects of a capability, quality by quality, and whether the capabilities at its level meet it.";
  if (!rubric) {
    return (
      <View title="Stability rubric">
        <PageHeader title="Stability rubric" lede={lede} />
        <Empty>None of the projects showing has the rubric.</Empty>
      </View>
    );
  }

  const rows = outcomeRows(state, state.outcomes);

  return (
    <ListPage title="Stability rubric" lede={lede} cards={cards(rows)}>
      <GuidelineNote />
      <Listing
        rows={rows}
        rowKey={(r) => r.doc.id}
        href={(r) => docHref("outcome", r.doc.id)}
        of={{ one: "expected outcome", many: "expected outcomes" }}
        term="outcome"
        search={(r) => `${r.doc.name} ${r.doc.id} ${r.doc.quality.name}`}
        filters={filters(state)}
        orders={orders(state)}
        item={outcomeItem}
        leadWidth={OUTCOME_LEAD}
        figureWidth={OUTCOME_FIGURE}
        empty="The rubric expects nothing."
      />
    </ListPage>
  );
}

function filters(state: DocqetState): ListFilter<OutcomeRow>[] {
  return [
    {
      id: "quality",
      label: "Quality",
      values: state.qualities.map((q) => q.id),
      name: (v) => {
        const q = state.qualities.find((x) => x.id === v);
        return q ? said(q.name, q.quality.question) : v;
      },
      of: (r) => r.doc.quality.id,
    },
    {
      id: "level",
      label: "Level",
      values: STABILITY_LEVEL_IDS,
      name: (v) => said(STABILITY[v as StabilityLevelId].name, `The outcomes ${STABILITY[v as StabilityLevelId].name} adds to the levels below it.`),
      of: (r) => r.doc.outcome.level,
    },
    metFilter,
  ];
}

function orders(state: DocqetState): ListOrder<OutcomeRow, ListGroup<OutcomeRow>>[] {
  return [
    {
      id: "quality",
      name: "Quality",
      note: "By quality, in the rubric's order, each from the level that first expects it.",
      groups: (rows) =>
        state.qualities.flatMap((q) => {
          const here = rows.filter((r) => r.doc.quality.id === q.id);
          return here.length
            ? [{ key: q.id, head: <QualityHead name={q.name} question={q.quality.question} />, href: docHref("quality", q.id), here: q.id, rows: here }]
            : [];
        }),
    },
    levelOrder({ band: (l) => ({ head: <StabilityMark level={l} statement={false} focusable={false} /> }) }),
    leastMetOrder,
  ];
}

/* A quality's band: its name, then the question it answers, quietly. */
function QualityHead({ name, question }: { name: string; question: string }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", flexWrap: "wrap", alignItems: "baseline", gap: "0 10px" }}>
      {name}
      <Box component="span" sx={{ fontSize: 12.5, fontWeight: 400, color: "text.secondary" }}>
        {question}
      </Box>
    </Box>
  );
}

/*
 * The three cards: how the outcomes stand, each part opening its filter; the
 * one the most capabilities don't meet; and how many some capability doesn't
 * meet.
 */
function cards(rows: OutcomeRow[]): [ReactNode, ReactNode, ReactNode] {
  const count = (m: Met) => rows.filter((r) => r.met === m).length;
  const least = [...rows].sort((a, b) => b.notMet - a.notMet || byRubric(a, b))[0];
  const notMet = rows.filter((r) => r.met === "gap");
  const notHeld = new Set(notMet.flatMap((r) => r.b.expectedBy.filter((e) => e.standing.standing === "gap").map((e) => e.capability.id))).size;
  return [
    <SpreadStat
      key="spread"
      label="Expected outcomes"
      term="outcome"
      value={rows.length}
      parts={MET_ORDER.map((m) => ({
        key: m,
        name: m === "none" ? "expected by none" : MET[m].name.toLowerCase(),
        n: count(m),
        color: MET_COLORS[m],
        href: listHref(undefined, { met: m }),
      }))}
      none="The rubric expects nothing"
    />,
    <FirstStat
      key="first"
      label="Least met"
      term="outcome"
      name={least?.notMet ? least.doc.name : null}
      note={
        least?.notMet
          ? `${least.doc.quality.name}: not met by ${least.notMet} of ${plural(least.b.expectedBy.length, "capability", "capabilities")}`
          : undefined
      }
      href={least ? docHref("outcome", least.doc.id) : undefined}
      none={{ value: "None", note: "Every capability meets what its level expects" }}
    />,
    <CountStat
      key="count"
      label="Not met"
      n={notMet.length}
      note={`By ${plural(notHeld, "capability", "capabilities")} that expect them`}
      none="Every capability meets what its level expects"
      href={listHref(undefined, { met: "gap" })}
    />,
  ];
}
