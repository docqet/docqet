// docqet:implements capability:view-the-rubric
import Box from "@mui/material/Box";
import DiamondOutlinedIcon from "@mui/icons-material/DiamondOutlined";
import { plural } from "../../components/names";
import { KindMark, PageHeader, Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocView, docGo, tabHref } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { DocBody, RelatedGroup, relatedTechnical } from "../../components/doc/Related";
import { KnownGapsStat } from "../../components/doc/Kept";
import { GAPS_TAB, GapsTab } from "../../components/doc/Open";
import { Missing } from "../../components/doc/Missing";
import { Trail } from "../../components/doc/Trail";
import { relatedDecisions, relatedTradeoffs } from "../../components/left/LeftDoc";
import { Guidance, rubricHref } from "../../components/rubric/RubricParts";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { STABILITY } from "../../components/stability/stability";
import { Listing } from "../../components/list/Listing";
import { OUTCOME_FIGURE, OUTCOME_LEAD, leastMetOrder, levelOrder, metFilter, outcomeItem, outcomeRows } from "../../components/rubric/OutcomeList";
import { docHref, type Route } from "../../routes";
import { find, outcomeBearing, type DocqetState, type Level, type OutcomeBearing, type OutcomeDoc, type QualityDoc } from "../../state";
import { BuiltInNote } from "./BuiltIn";

/* A quality's page, or what shows when the rubric showing has none by that name. */
export default function QualityPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const quality = find(state.qualities, id);
  if (!quality) return <Missing kind="quality" id={`quality:${id}`} instead={{ href: rubricHref(), label: "See the stability rubric" }} />;
  return <QualityView state={state} doc={quality} route={route} />;
}

const OUTCOMES_TAB = "outcomes";

/* Each outcome with what bears on it, and whether a capability that expects it doesn't meet it. */
type Bearing = { doc: OutcomeDoc; b: OutcomeBearing; notMet: number };

/*
 * A quality of the rubric, laid out as every doc page is. It's built into
 * Docqet, so every project has it. First where it sits, under the stability
 * rubric, its name and the question it answers. Then how many outcomes it
 * expects across the levels, how many aren't met by some capability that
 * expects them, and the known gaps that say so. Its tabs: why it matters;
 * each level's outcomes, with where each stands; and its gaps. Beside them,
 * what meets its outcomes, the tradeoffs that fall short of them on
 * purpose, and the open decisions on whether to meet them.
 */
function QualityView({ state, doc, route }: { state: DocqetState; doc: QualityDoc; route: Route }) {
  const go = docGo(state);
  const bearings: Bearing[] = state.outcomes
    .filter((o) => o.quality.id === doc.id)
    .map((o) => {
      const b = outcomeBearing(state, o.outcome);
      return { doc: o, b, notMet: b.expectedBy.filter((e) => e.standing.standing === "gap").length };
    });
  const unique = <T extends { id: string }>(xs: T[]) => [...new Map(xs.map((x) => [x.id, x])).values()];
  const gaps = unique(bearings.flatMap((x) => x.b.gaps));
  const short = bearings.filter((x) => x.notMet);
  const notHeld = new Set(bearings.flatMap((x) => x.b.expectedBy.filter((e) => e.standing.standing === "gap").map((e) => e.capability.id))).size;

  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: OUTCOMES_TAB, label: "Outcomes", term: "outcome", count: bearings.length },
    ...(gaps.length ? [{ id: GAPS_TAB, label: "Gaps", term: "gap" as const, count: gaps.length }] : []),
  ];
  const tab = currentTab(route, tabs);

  return (
    <DocView title={doc.name} route={route}>
      <PageHeader
        trail={<Trail state={state} route={route} />}
        icon={
          <KindMark term="quality" label="Quality">
            <DiamondOutlinedIcon />
          </KindMark>
        }
        title={doc.name}
        lede={doc.quality.question}
        stats={
          <>
            <Stat
              label="Outcomes"
              term="outcome"
              value={plural(bearings.length, "outcome", "outcomes")}
              note={`Across ${plural(new Set(bearings.map((x) => x.doc.outcome.level)).size, "level", "levels")}`}
              href={tabHref(OUTCOMES_TAB)}
            />
            <Stat
              label="Not met"
              value={short.length ? plural(short.length, "outcome", "outcomes") : "None"}
              note={short.length ? `By ${plural(notHeld, "capability", "capabilities")} that expect them` : "Every capability meets what its level expects"}
              tone={short.length ? "warn" : undefined}
              href={short.length ? tabHref(OUTCOMES_TAB) : undefined}
            />
            <KnownGapsStat gaps={gaps.length} notHeld={notHeld} href={tabHref(GAPS_TAB)} />
          </>
        }
      />
      <DocBody
        here={{ state, kind: "quality", id: doc.id }}
        related={
          <>
            <RelatedGroup through label="Met by" term="mechanism" items={relatedTechnical(unique(bearings.flatMap((x) => x.b.metBy)))} />
            <RelatedGroup through label="Not met by choice" term="tradeoff" items={relatedTradeoffs(unique(bearings.flatMap((x) => x.b.tradeoffs)))} />
            <RelatedGroup through label="Waits on" term="open-decision" items={relatedDecisions(unique(bearings.flatMap((x) => x.b.decisions)))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="quality" doc={doc}>
            <Box component="p" sx={{ maxWidth: "72ch", fontSize: 15, lineHeight: 1.7 }}>
              {doc.quality.why}
            </Box>
            <BuiltInNote href={rubricHref(null, doc.id)}>
              One of the rubric&rsquo;s ten qualities, each a question someone asks before depending on the work.
            </BuiltInNote>
          </About>
        ) : null}
        {tab === OUTCOMES_TAB ? <Outcomes state={state} doc={doc} /> : null}
        {tab === GAPS_TAB ? <GapsTab state={state} open={{ gaps: gaps.map((gap) => ({ gap })) }} /> : null}
      </DocBody>
    </DocView>
  );
}

/*
 * Each level's outcomes for the quality, as every list of outcomes shows
 * them, under a band per level: how much the level asks of it, with how
 * meeting it might look and what may be overengineering where the level
 * says so as a whole. Each outcome shows how it stands across the
 * capabilities that expect it. A level that adds nothing says so.
 */
function Outcomes({ state, doc }: { state: DocqetState; doc: QualityDoc }) {
  const rows = outcomeRows(
    state,
    state.outcomes.filter((o) => o.quality.id === doc.id),
  );
  const entry = (l: Level) => doc.quality.levels.find((e) => e.level === l);
  return (
    <Section
      title="Outcomes"
      term="outcome"
      note="What each level expects of it. A level keeps every outcome below it, unless one says when a later level replaces it."
    >
      <Listing
        rows={rows}
        rowKey={(r) => r.doc.id}
        href={(r) => docHref("outcome", r.doc.id)}
        of={{ one: "outcome", many: "outcomes" }}
        title={null}
        filters={[metFilter]}
        orders={[
          levelOrder({
            all: true,
            band: (l) => {
              const e = entry(l);
              return {
                head: <LevelHead level={l} summary={e?.summary ?? null} />,
                figure:
                  state.rubric && e && (e.implementation.length || e.overengineering.length) ? (
                    <Guidance implementation={e.implementation} overengineering={e.overengineering} rubric={state.rubric} />
                  ) : undefined,
                empty: `Nothing new expected at ${STABILITY[l].name}.`,
              };
            },
          }),
          leastMetOrder,
        ]}
        item={outcomeItem}
        leadWidth={OUTCOME_LEAD}
        figureWidth={OUTCOME_FIGURE}
        empty="The rubric expects nothing of it."
      />
    </Section>
  );
}

/* A level's band: its mark, then how much it asks of the quality, quietly. */
function LevelHead({ level, summary }: { level: Level; summary: string | null }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", flexWrap: "wrap", alignItems: "baseline", gap: "0 10px" }}>
      <StabilityMark level={level} statement={false} focusable={false} />
      {summary ? (
        <Box component="span" sx={{ fontSize: 12.5, fontWeight: 400, color: "text.secondary" }}>
          {summary}
        </Box>
      ) : null}
    </Box>
  );
}
