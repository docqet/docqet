// docqet:implements capability:view-the-rubric
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import { plural } from "../../components/names";
import { KindMark, PageHeader, Section, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocView, docGo, tabHref } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { DocBody, RelatedGroup, relatedTechnical } from "../../components/doc/Related";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { KnownGapsStat } from "../../components/doc/Kept";
import { GAPS_TAB, GapsTab } from "../../components/doc/Open";
import { Missing } from "../../components/doc/Missing";
import { Trail } from "../../components/doc/Trail";
import { relatedDecisions, relatedTradeoffs } from "../../components/left/LeftDoc";
import { LEFT_KINDS, LeftLabel, gapKind } from "../../components/left/LeftMark";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { rubricHref } from "../../components/rubric/RubricParts";
import { OUTCOME_STANDING_WORDS } from "../../components/peek/summary";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { STABILITY } from "../../components/stability/stability";
import { StandingMark } from "../../components/standing/StandingMark";
import { docHref, type Route } from "../../routes";
import { find, outcomeBearing, type Capability, type DocqetState, type OutcomeBearing, type OutcomeDoc } from "../../state";
import { BuiltInNote } from "./BuiltIn";
import { OutcomeExamples } from "./Examples";

/* An expected outcome's page, or what shows when the rubric showing has none by that name. */
export default function OutcomePage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const outcome = find(state.outcomes, id);
  if (!outcome) return <Missing kind="expected outcome" id={`outcome:${id}`} instead={{ href: rubricHref(), label: "See the stability rubric" }} />;
  return <OutcomeView state={state} doc={outcome} route={route} />;
}

const CAPABILITIES_TAB = "capabilities";

/*
 * An expected outcome, laid out as every doc page is. It's built into
 * Docqet, so every project has it. First where it sits, under the stability
 * rubric and its quality, and what it expects, as its name. Then the level
 * that expects it, how many of the capabilities at that level or above meet
 * it, and how many known gaps say it isn't met. Its tabs: what it is, with
 * how meeting it might look and what may be overengineering; each
 * capability that expects it and where it stands there, with what says so;
 * and its gaps. Beside them, what meets it, the tradeoffs that fall short
 * of it on purpose, and the open decisions on whether to meet it.
 */
function OutcomeView({ state, doc, route }: { state: DocqetState; doc: OutcomeDoc; route: Route }) {
  const go = docGo(state);
  const { outcome, quality } = doc;
  const b = outcomeBearing(state, outcome);
  const notMet = b.expectedBy.filter((e) => e.standing.standing === "gap");
  const met = b.expectedBy.filter((e) => e.standing.standing === "evidence" || e.standing.standing === "trust");
  const evidenced = met.filter((e) => e.standing.standing === "evidence").length;
  const rubric = state.rubric;

  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: CAPABILITIES_TAB, label: "Capabilities", term: "capability", count: b.expectedBy.length },
    ...(b.gaps.length ? [{ id: GAPS_TAB, label: "Gaps", term: "gap" as const, count: b.gaps.length }] : []),
  ];
  const tab = currentTab(route, tabs);

  return (
    <DocView title={doc.name} route={route}>
      <PageHeader
        trail={<Trail state={state} route={route} />}
        icon={
          <KindMark term="outcome" label="Expected outcome">
            <FlagOutlinedIcon />
          </KindMark>
        }
        title={doc.name}
        stats={
          <>
            <Stat
              label="Expected"
              term="stability"
              value={<StabilityMark level={outcome.level} statement={false} />}
              note={outcome.until ? `Through ${STABILITY[outcome.until].name}, then a later level replaces it` : "And at every level above it"}
              href={rubricHref(outcome.level, quality.id)}
            />
            <Stat
              label="Met"
              value={b.expectedBy.length ? `${met.length} of ${plural(b.expectedBy.length, "capability", "capabilities")}` : "Expected by none"}
              note={
                !b.expectedBy.length
                  ? "No capability showing is at a level that expects it"
                  : !met.length
                    ? "None meets it yet"
                    : !evidenced
                      ? "On trust: nothing says it meets it"
                      : `${evidenced} with evidence`
              }
              tone={notMet.length ? "warn" : undefined}
              href={b.expectedBy.length ? tabHref(CAPABILITIES_TAB) : undefined}
            />
            <KnownGapsStat gaps={b.gaps.length} notHeld={notMet.length} href={tabHref(GAPS_TAB)} />
          </>
        }
      />
      <DocBody
        here={{ state, kind: "outcome", id: doc.id }}
        related={
          <>
            <RelatedGroup label="Met by" term="mechanism" items={relatedTechnical(b.metBy)} />
            <RelatedGroup label="Not met by choice" term="tradeoff" items={relatedTradeoffs(b.tradeoffs)} />
            <RelatedGroup label="Waits on" term="open-decision" items={relatedDecisions(b.decisions)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="outcome" doc={doc}>
            <BuiltInNote href={rubricHref(outcome.level, quality.id)}>
              One of {STABILITY[outcome.level].name}&rsquo;s outcomes for {quality.name.toLowerCase()}, so every capability at{" "}
              {outcome.until ? `${STABILITY[outcome.level].name} through ${STABILITY[outcome.until].name}` : `${STABILITY[outcome.level].name} or above`} claims
              it, unless a gap, tradeoff or open decision says otherwise.
            </BuiltInNote>
            {rubric ? <OutcomeExamples outcome={outcome} rubric={rubric} /> : null}
          </About>
        ) : null}
        {tab === CAPABILITIES_TAB ? (
          <Section title="Capabilities" term="capability" note="Each capability whose level expects it, and where it stands there, those not meeting it first.">
            <CapabilityList
              state={state}
              capabilities={b.expectedBy.map((e) => e.capability)}
              extra={[{ id: "stands", head: "Stands", width: 190, cell: (c) => <Stands bearing={b} capability={c} /> }]}
              empty="No capability showing is at a level that expects it."
            />
          </Section>
        ) : null}
        {tab === GAPS_TAB ? <GapsTab state={state} open={{ gaps: b.gaps.map((gap) => ({ gap })) }} /> : null}
      </DocBody>
    </DocView>
  );
}

/* Where it stands for one capability, in words beside its mark, and what says so: a gap, a tradeoff or an open decision, each linking to its page. */
function Stands({ bearing, capability }: { bearing: OutcomeBearing; capability: Capability }) {
  const s = bearing.expectedBy.find((e) => e.capability.id === capability.id)?.standing;
  if (!s) return null;
  const words = OUTCOME_STANDING_WORDS[s.standing];
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Box component="span" sx={{ display: "inline-flex", alignItems: "flex-start", gap: 0.75, whiteSpace: "nowrap" }}>
        <StandingMark standing={s.standing} label={words} />
        {words}
      </Box>
      {s.gaps.map((g) => (
        <Why
          key={g.id}
          href={docHref("gap", g.id)}
          label={
            <LeftLabel kind={gapKind(g)} size={12}>
              {LEFT_KINDS[gapKind(g)].one}
            </LeftLabel>
          }
        >
          <InlineMarkdown text={g.name} />
        </Why>
      ))}
      {s.tradeoffs.map((t) => (
        <Why
          key={t.id}
          href={docHref("tradeoff", t.id)}
          label={
            <LeftLabel kind="tradeoff" size={12}>
              Tradeoff
            </LeftLabel>
          }
        >
          <InlineMarkdown text={t.name} />
        </Why>
      ))}
      {s.decisions.map((d) => (
        <Why
          key={d.id}
          href={docHref("decision", d.id)}
          label={
            <LeftLabel kind="decision" size={12}>
              Open decision
            </LeftLabel>
          }
        >
          <InlineMarkdown text={d.question} />
        </Why>
      ))}
    </Box>
  );
}

/* What says it isn't met, or isn't settled: its kind over its name, as a link. */
function Why({ href, label, children }: { href: string; label: ReactNode; children: ReactNode }) {
  return (
    <Box
      component="a"
      href={href}
      sx={{ display: "grid", gap: "1px", fontSize: 12.5, lineHeight: 1.4, color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }}
    >
      <Box component="span" sx={{ fontSize: 11, color: "text.disabled" }}>
        {label}
      </Box>
      <span>{children}</span>
    </Box>
  );
}
