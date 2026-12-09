// docqet:implements capability:view-level-claims
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { STABILITY } from "../../../components/stability/stability";
import { StabilityMark } from "../../../components/stability/StabilityMark";
import { LEFT_KINDS, LeftLabel, LeftMark, gapKind } from "../../../components/left/LeftMark";
import { InlineMarkdown } from "../../../components/markdown/Markdown";
import { STANDING_COLORS, StandingMark, type Standing } from "../../../components/standing/StandingMark";
import { TechnicalLink } from "../../../components/Technical";
import { RULE_STANDING_LABELS, plural } from "../../../components/names";
import { DocLink } from "../../../components/indexParts";
import { Guidance, OutcomeText, rubricHref } from "../../../components/rubric/RubricParts";
import { docHref } from "../../../routes";
import {
  nextLevel,
  outcomesOf,
  ruleOrConstraintRef,
  type Capability,
  type ExpectedOutcome,
  type Level,
  type OutcomeStanding,
  type Rubric,
  type RubricQuality,
  type RuleOrConstraint,
  type RuleStanding,
} from "../../../state";

/*
 * Where a capability stands against its own level, for its Stability tab:
 * how many of the outcomes its level expects it meets, as a figure and a
 * bar, then its outcomes in groups, each a card headed by its level: those
 * not met, not met by choice and open first, each with what says so; then
 * those met; then what the next level would add, each an open circle, since
 * nothing expects it yet. What each level means, and how meeting an outcome
 * might look, are on the rubric's page, which this links to; only outcomes
 * still to be met carry their guidance here, where someone is deciding what
 * to build.
 *
 * Each outcome its level expects is not met where a gap affects it, on the
 * capability or on what it's built on; not met by choice where a tradeoff
 * does; open where an open decision there is on whether to meet it; met with
 * evidence where a mechanism or component it's built on says it meets it;
 * and otherwise met on the level's word. A draft is expected to meet none.
 * The outcome worked out from the rules and constraints it follows, which
 * nothing names, is not met where a gap affects one of them; `followed`
 * are those, each listed under it with how it stands.
 */
export function StabilityStanding({ rubric, capability, followed }: { rubric: Rubric; capability: Capability; followed: RuleOrConstraint[] }) {
  const own = capability.stability;
  const next = nextLevel(own);
  const all = rubric.qualities.flatMap((quality) => outcomesOf(quality).map((outcome) => ({ quality, outcome })));
  /* What the next level adds: the outcomes it starts expecting. */
  const adds = next ? all.filter(({ outcome }) => outcome.level === next) : [];

  if (own === null) {
    return (
      <Box component="p" sx={leadSx}>
        A draft, declared and not started, so nothing is expected of it yet. As a Prototype, it would be expected to meet{" "}
        {plural(adds.length, "outcome", "outcomes")}. <a href={rubricHref({ level: next })}>See what each level expects</a>
      </Box>
    );
  }

  const standing = (o: ExpectedOutcome): Standing => capability.outcomes[o.id]?.standing ?? "not-expected";
  const expected = all.filter(({ outcome }) => standing(outcome) !== "not-expected");
  const having = (...standings: Standing[]) => expected.filter(({ outcome }) => standings.includes(standing(outcome)));
  const notMet = having("gap");
  const byChoice = having("tradeoff");
  const open = having("open");
  const evidence = having("evidence");
  const trust = having("trust");
  const met = [...evidence, ...trust];
  const name = STABILITY[own].name;
  /* The bar's parts and its legend, in the order the groups come, those with none left out. */
  const parts: { standing: Standing; count: number; label: string }[] = [
    { standing: "gap" as const, count: notMet.length, label: "not met" },
    { standing: "tradeoff" as const, count: byChoice.length, label: "not met by choice" },
    { standing: "open" as const, count: open.length, label: "open" },
    { standing: "evidence" as const, count: evidence.length, label: "met with evidence" },
    { standing: "trust" as const, count: trust.length, label: `met on ${name}'s word` },
  ].filter((p) => p.count);

  return (
    <div>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: "4px 16px" }}>
        <Box component="p" sx={{ fontSize: 15, fontWeight: 650 }}>
          <Box component="span" sx={{ fontSize: 22, fontWeight: 700, color: notMet.length ? "warning.main" : "success.main" }}>
            {met.length} of {expected.length}
          </Box>{" "}
          outcomes met
        </Box>
        <Box component="a" href={rubricHref({ capability: capability.id })} sx={{ fontSize: 13 }}>
          See it on the rubric
        </Box>
      </Box>
      <Box
        role="img"
        aria-label={parts.map((p) => `${p.count} ${p.label}`).join(", ")}
        sx={{ display: "flex", gap: "2px", height: 6, mt: 1, borderRadius: 999, overflow: "hidden" }}
      >
        {parts.map((p) => (
          <Box key={p.standing} sx={{ flex: p.count, bgcolor: STANDING_COLORS[p.standing] }} />
        ))}
      </Box>
      <Box component="ul" sx={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", mt: 1, mb: 3, fontSize: 12.5, color: "text.secondary" }}>
        {parts.map((p) => (
          <Box component="li" key={p.standing} sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
            <Box component="span" sx={{ width: 8, height: 8, borderRadius: "2px", bgcolor: STANDING_COLORS[p.standing] }} />
            {p.count} {p.label}
          </Box>
        ))}
      </Box>

      <Box sx={{ display: "grid", gap: 2 }}>
        <Group level={own} title="Not met" followed={followed} items={notMet} capability={capability} rubric={rubric} guidance />
        <Group level={own} title="Not met, by choice" followed={followed} items={byChoice} capability={capability} rubric={rubric} />
        <Group level={own} title="Open" followed={followed} items={open} capability={capability} rubric={rubric} guidance />
        <Group level={own} title="Met" followed={followed} items={met} capability={capability} rubric={rubric} />
        {next && adds.length ? (
          <Card
            level={next}
            title="What it would add"
            count={adds.length}
            note={`Expected once it's promoted to ${STABILITY[next].name}. Nothing expects these of it yet.`}
          >
            {adds.map(({ quality, outcome }) => (
              <Row key={outcome.id} standing="not-expected" label={`Expected from ${STABILITY[next].name}`} quality={quality}>
                <OutcomeText outcome={outcome} />
              </Row>
            ))}
          </Card>
        ) : null}
      </Box>
    </div>
  );
}

type Item = { quality: RubricQuality; outcome: ExpectedOutcome };

/*
 * One standing's outcomes, as a card: those not met or open each with what
 * says so and, where `guidance`, how meeting it might look; those met with
 * what meets them, if anything does. The outcome worked out from what it
 * follows has, in their place, the rules and constraints it follows, each
 * with how it stands and any gap that says it doesn't hold. A standing with
 * none isn't shown.
 */
function Group({
  level,
  title,
  items,
  capability,
  rubric,
  followed,
  guidance = false,
}: {
  level: Level;
  title: string;
  items: Item[];
  capability: Capability;
  rubric: Rubric;
  followed: RuleOrConstraint[];
  guidance?: boolean;
}) {
  if (!items.length) return null;
  return (
    <Card level={level} title={title} count={items.length}>
      {items.map(({ quality, outcome }) => {
        const of = capability.outcomes[outcome.id];
        if (outcome.from === "follows") {
          return (
            <Row key={outcome.id} standing={of.standing} label={STANDING_LABELS[of.standing]} quality={quality}>
              <OutcomeText outcome={outcome} />
              <Followed followed={followed} capability={capability} standing={of} />
            </Row>
          );
        }
        return (
          <Row key={outcome.id} standing={of.standing} label={STANDING_LABELS[of.standing]} quality={quality}>
            <OutcomeText outcome={outcome} />
            {of.by.length ? <MetBy by={of.by} /> : null}
            {guidance ? <Guidance implementation={outcome.implementation} overengineering={outcome.overengineering} rubric={rubric} /> : null}
            {of.gaps.map((g) => (
              <OutcomeNote
                key={g.id}
                label={
                  <LeftLabel kind={gapKind(g)} size={13}>
                    {LEFT_KINDS[gapKind(g)].one}
                  </LeftLabel>
                }
              >
                <a href={docHref("gap", g.id)}>{g.name}</a>
              </OutcomeNote>
            ))}
            {of.tradeoffs.map((t) => (
              <OutcomeNote
                key={t.id}
                label={
                  <LeftLabel kind="tradeoff" size={13}>
                    Tradeoff
                  </LeftLabel>
                }
              >
                <a href={docHref("tradeoff", t.id)}>{t.name}</a>
              </OutcomeNote>
            ))}
            {of.decisions.map((d) => (
              <OutcomeNote
                key={d.id}
                decision
                label={
                  <LeftLabel kind="decision" size={13}>
                    Open decision
                  </LeftLabel>
                }
              >
                <a href={docHref("decision", d.id)}>
                  <InlineMarkdown text={d.question} />
                </a>
              </OutcomeNote>
            ))}
          </Row>
        );
      })}
    </Card>
  );
}

/* A group of outcomes: a header with the level they're expected at, what the group is and how many, a note if any, then a row each. */
function Card({ level, title, count, note, children }: { level: Level; title: string; count: number; note?: string; children: ReactNode }) {
  return (
    <Box component="section" sx={cardSx}>
      <Box component="header" sx={cardHeaderSx}>
        <Box component="h3" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px", fontSize: 14, fontWeight: 700 }}>
          <StabilityMark level={level} statement={false} />
          <span>
            {title}
            <Box component="span" sx={{ ml: 0.75, fontSize: 12, fontWeight: 600, color: "text.disabled" }}>
              {count}
            </Box>
          </span>
        </Box>
        {note ? (
          <Box component="p" sx={{ mt: 0.5, fontSize: 12.5, color: "text.secondary" }}>
            {note}
          </Box>
        ) : null}
      </Box>
      <Box component="ul">{children}</Box>
    </Box>
  );
}

/* An outcome: its standing, what it expects with anything under it, and its quality, at the right on a wide screen and under it on a phone. */
function Row({ standing, label, quality, children }: { standing: Standing; label: string; quality: RubricQuality; children: ReactNode }) {
  return (
    <Box component="li" sx={rowSx}>
      <StandingMark standing={standing} label={label} />
      <Box sx={{ minWidth: 0 }}>{children}</Box>
      <Box
        component="a"
        href={docHref("quality", quality.id)}
        sx={{
          gridColumn: { xs: 2, sm: 3 },
          justifySelf: "start",
          mt: { xs: 0, sm: "1px" },
          fontSize: 12,
          color: "text.disabled",
          textDecoration: "none",
          whiteSpace: "nowrap",
          "&:hover": { color: "primary.main" },
        }}
      >
        {quality.name}
      </Box>
    </Box>
  );
}

/* What says an outcome isn't met, by a gap or by choice, or that whether to meet it is open: its kind over its name, in a gap's color or a decision's. */
function OutcomeNote({ label, decision = false, children }: { label: ReactNode; decision?: boolean; children: ReactNode }) {
  return (
    <Box
      component="p"
      sx={{
        mt: 0.75,
        px: 1,
        py: 0.75,
        fontSize: 12.5,
        color: "text.primary",
        bgcolor: (t) => `color-mix(in srgb, ${decision ? t.vars.palette.decision.main : t.vars.palette.warning.main} ${decision ? 7 : 9}%, transparent)`,
        borderLeft: 2,
        borderColor: decision ? "decision.main" : "warning.main",
        borderRadius: "0 6px 6px 0",
        "& a": { color: "inherit", textDecorationColor: (t) => t.vars.palette.surface.borderStrong, "&:hover": { color: "primary.main" } },
      }}
    >
      <Box
        component="span"
        sx={{ display: "block", fontSize: 11, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "text.disabled" }}
      >
        {label}
      </Box>
      {children}
    </Box>
  );
}

/*
 * The rules and constraints a capability follows, under the outcome worked
 * out from them, those not held first, then by name: each with its standing's
 * mark, its name, and how it stands in words, with, where it isn't held, the
 * gaps that say so. One a gap says doesn't hold leaves the outcome unmet.
 */
function Followed({ followed, capability, standing }: { followed: RuleOrConstraint[]; capability: Capability; standing: OutcomeStanding }) {
  if (!followed.length) {
    return <Box sx={{ mt: 0.5, fontSize: 12.5, color: "text.disabled" }}>It follows no rules or constraints.</Box>;
  }
  const rows = followed.map((f) => {
    const unheld = standing.unheld.find((u) => ruleOrConstraintRef(u.held) === ruleOrConstraintRef(f));
    const own: RuleStanding | undefined = f.kind === "rule" ? capability.ruleStandings[f.rule.id] : capability.constraintStandings[f.constraint.id];
    const doc = f.kind === "rule" ? f.rule : f.constraint;
    return { f, doc, gaps: unheld?.gaps ?? [], standing: unheld ? ("gap" as const) : (own ?? "trust") };
  });
  rows.sort((a, b) => Number(b.standing === "gap") - Number(a.standing === "gap") || a.doc.name.localeCompare(b.doc.name));
  return (
    <Box component="ul" aria-label="The rules and constraints it follows" sx={{ display: "grid", gap: 0.5, mt: 0.75 }}>
      {rows.map(({ f, doc, gaps, standing: s }) => (
        <Box component="li" key={ruleOrConstraintRef(f)} sx={{ display: "grid", gridTemplateColumns: "16px minmax(0, 1fr)", columnGap: 1, fontSize: 13 }}>
          <StandingMark standing={s} label={RULE_STANDING_LABELS[s]} />
          <Box sx={{ minWidth: 0 }}>
            <DocLink kind={f.kind} id={doc.id} name={doc.name} sx={{ maxWidth: "100%", fontWeight: 500, verticalAlign: "top" }} />
            <Box component="span" sx={{ ml: 1, fontSize: 12, color: s === "gap" ? "warning.main" : "text.disabled", fontWeight: s === "gap" ? 600 : 400 }}>
              {s === "gap" ? "Not held" : RULE_STANDING_LABELS[s]}
            </Box>
            {gaps.map((g) => (
              <Box
                component="a"
                key={g.id}
                href={docHref("gap", g.id)}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 0.75,
                  mt: 0.25,
                  fontSize: 12.5,
                  color: "text.secondary",
                  textDecoration: "none",
                  "&:hover": { color: "primary.main", textDecoration: "underline" },
                }}
              >
                <LeftMark kind={gapKind(g)} size={13} decorative />
                {g.name}
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/* What meets an outcome, on its line: the mechanisms and components that say so. */
function MetBy({ by }: { by: Capability["outcomes"][string]["by"] }) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "2px 6px",
        ml: 1,
        fontSize: 12,
        color: "text.disabled",
        verticalAlign: "1px",
        "& a": { color: "concept.main", textDecoration: "none", "&:hover": { textDecoration: "underline" }, "& svg": { fontSize: 13 } },
      }}
    >
      met by
      {by.map((e) => (
        <TechnicalLink key={e.id} doc={e} />
      ))}
    </Box>
  );
}

const STANDING_LABELS: Record<Standing, string> = {
  evidence: "Met, with evidence",
  trust: "Met, on its level's word",
  gap: "Not met",
  tradeoff: "Not met, by choice",
  open: "Open: a decision on whether to meet it",
  "not-expected": "Not expected at its level",
};

const leadSx: SystemStyleObject<Theme> = { maxWidth: 760, mb: 2.5, fontSize: 13.5, lineHeight: 1.55, color: "text.secondary" };

const cardSx: SystemStyleObject<Theme> = {
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
  overflow: "hidden",
};

const cardHeaderSx: SystemStyleObject<Theme> = { px: 2, py: 1.25, borderBottom: 1, borderColor: "divider" };

const rowSx: SystemStyleObject<Theme> = {
  display: "grid",
  gridTemplateColumns: { xs: "18px minmax(0, 1fr)", sm: "18px minmax(0, 1fr) auto" },
  columnGap: 1.25,
  rowGap: 0.25,
  px: 2,
  py: 1.1,
  fontSize: 13.5,
  lineHeight: 1.5,
  "& + &": { borderTop: 1, borderColor: "divider" },
};
