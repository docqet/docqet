import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { STABILITY } from "../../../components/stability/stability";
import { StabilityMark } from "../../../components/stability/StabilityMark";
import { LEFT_KINDS, LeftLabel, gapKind } from "../../../components/left/LeftMark";
import { InlineMarkdown } from "../../../components/markdown/Markdown";
import { StandingMark, type Standing } from "../../../components/standing/StandingMark";
import { TechnicalLink } from "../../../components/Technical";
import { plural } from "../../../components/names";
import { Guidance, rubricHref } from "../../../components/rubric/RubricParts";
import { docHref } from "../../../routes";
import { nextLevel, outcomesOf, type Capability, type ExpectedOutcome, type Rubric, type RubricQuality } from "../../../state";

/*
 * Where a capability stands against its own level, for its Stability tab:
 * how many of the outcomes its level expects it meets, then those it
 * doesn't, each with what says so, first. What it meets folds into a list of
 * its own, and what the next level would add into another, outcome text
 * only. What each level means, and how meeting an outcome might look, are on
 * the rubric's page, which this links to; only outcomes still to be met
 * carry their guidance here, where someone is deciding what to build.
 *
 * Each outcome its level expects is not met where a gap affects it, on the
 * capability or on what it's built on; not met by choice where a tradeoff
 * does; open where an open decision there is on whether to meet it; met with
 * evidence where a mechanism or component it's built on says it meets it;
 * and otherwise met on the level's word. A draft claims none.
 */
export function StabilityStanding({ rubric, capability }: { rubric: Rubric; capability: Capability }) {
  const own = capability.stability;
  const next = nextLevel(own);
  const all = rubric.qualities.flatMap((quality) => outcomesOf(quality).map((outcome) => ({ quality, outcome })));
  /* What the next level adds: the outcomes it starts expecting. */
  const adds = next ? all.filter(({ outcome }) => outcome.level === next) : [];

  if (own === null) {
    return (
      <Box component="p" sx={leadSx}>
        A draft, declared and not started, so it claims nothing yet. As a Prototype, it would be expected to meet {plural(adds.length, "outcome", "outcomes")}.{" "}
        <a href={rubricHref(next)}>See what each level expects</a>
      </Box>
    );
  }

  const standing = (o: ExpectedOutcome): Standing => capability.outcomes[o.id]?.standing ?? "not-expected";
  const expected = all.filter(({ outcome }) => standing(outcome) !== "not-expected");
  const having = (...standings: Standing[]) => expected.filter(({ outcome }) => standings.includes(standing(outcome)));
  const notMet = having("gap");
  const byChoice = having("tradeoff");
  const open = having("open");
  const met = having("evidence", "trust");
  const evidence = having("evidence").length;
  const name = STABILITY[own].name;

  return (
    <div>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px", mb: 0.75 }}>
        <StabilityMark level={own} size="extra-long" statement={false} />
        <Box component="strong" sx={{ fontSize: 15, color: notMet.length ? "warning.main" : "success.main" }}>
          {met.length} of {expected.length} outcomes met
        </Box>
      </Box>
      <Box component="p" sx={leadSx}>
        {[
          notMet.length ? `${notMet.length} not met` : null,
          byChoice.length ? `${byChoice.length} not met by choice` : null,
          open.length ? `${open.length} open` : null,
          `${evidence} met with evidence from what it's built on, and the rest on ${name}'s word`,
        ]
          .filter(Boolean)
          .join(" · ")}
        . <a href={rubricHref(own)}>What each level means</a>
      </Box>

      <Group title="Not met" items={notMet} capability={capability} rubric={rubric} guidance />
      <Group title="Not met, by choice" items={byChoice} capability={capability} rubric={rubric} />
      <Group title="Open" items={open} capability={capability} rubric={rubric} guidance />
      <Group title="Met" items={met} capability={capability} rubric={rubric} folded />
      {next ? (
        <Fold title={`At ${STABILITY[next].name}`} count={adds.length} note={`What promoting it to ${STABILITY[next].name} would add.`}>
          <Box component="ul" sx={listSx}>
            {adds.map(({ quality, outcome }) => (
              <Box component="li" key={outcome.id} sx={rowSx}>
                <StabilityMark level={next} size="short" statement={false} focusable={false} />
                <div>
                  {outcome.text} <QualityTag quality={quality} level={next} />
                </div>
              </Box>
            ))}
          </Box>
        </Fold>
      ) : null}
    </div>
  );
}

type Item = { quality: RubricQuality; outcome: ExpectedOutcome };

/*
 * One standing's outcomes: those not met or open in full, each with what
 * says so and, where `guidance`, how meeting it might look; those met folded,
 * a line each. A standing with none isn't shown.
 */
function Group({
  title,
  items,
  capability,
  rubric,
  guidance = false,
  folded = false,
}: {
  title: string;
  items: Item[];
  capability: Capability;
  rubric: Rubric;
  guidance?: boolean;
  folded?: boolean;
}) {
  if (!items.length) return null;
  const rows = (
    <Box component="ul" sx={listSx}>
      {items.map(({ quality, outcome }) => {
        const of = capability.outcomes[outcome.id];
        return (
          <Box component="li" key={outcome.id} sx={rowSx}>
            <StandingMark standing={of.standing} label={STANDING_LABELS[of.standing]} />
            <div>
              {outcome.text} <QualityTag quality={quality} level={outcome.level} />
              {folded ? (
                of.by.length ? (
                  <MetBy capability={capability} outcome={outcome} />
                ) : null
              ) : (
                <>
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
                </>
              )}
            </div>
          </Box>
        );
      })}
    </Box>
  );
  if (folded)
    return (
      <Fold title={title} count={items.length}>
        {rows}
      </Fold>
    );
  return (
    <Box component="section" sx={groupSx}>
      <Box component="h3" sx={groupTitleSx}>
        {title}{" "}
        <Box component="span" sx={countSx}>
          {items.length}
        </Box>
      </Box>
      {rows}
    </Box>
  );
}

/* A group folded until opened: its title and count, and a note when open. */
function Fold({ title, count, note, children }: { title: string; count: number; note?: string; children: ReactNode }) {
  if (!count) return null;
  return (
    <Box component="details" sx={[groupSx, { "& > summary": { cursor: "pointer", "&:hover": { color: "primary.main" } } }]}>
      <Box component="summary" sx={groupTitleSx}>
        {title}{" "}
        <Box component="span" sx={countSx}>
          {count}
        </Box>
      </Box>
      {note ? (
        <Box component="p" sx={{ mt: 0.75, fontSize: 12.5, color: "text.secondary" }}>
          {note}
        </Box>
      ) : null}
      {children}
    </Box>
  );
}

/* An outcome's quality and level, small, opening the quality on the rubric's page at that level. */
function QualityTag({ quality, level }: { quality: RubricQuality; level: ExpectedOutcome["level"] }) {
  return (
    <Box
      component="a"
      href={rubricHref(level, quality.id)}
      sx={{ ml: 0.5, fontSize: 12, color: "text.disabled", textDecoration: "none", whiteSpace: "nowrap", "&:hover": { color: "primary.main" } }}
    >
      {quality.name}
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
        bgcolor: (t) => `color-mix(in srgb, ${decision ? t.vars.palette.primary.main : t.vars.palette.warning.main} ${decision ? 7 : 9}%, transparent)`,
        borderLeft: 2,
        borderColor: decision ? "primary.main" : "warning.main",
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

/* What meets an outcome, on its line: the mechanisms and components that say so. */
function MetBy({ capability, outcome }: { capability: Capability; outcome: ExpectedOutcome }) {
  const by = capability.outcomes[outcome.id].by;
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
      by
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

const groupSx: SystemStyleObject<Theme> = { pt: 1.75, pb: 1.5, borderTop: 1, borderColor: "divider" };

const groupTitleSx: SystemStyleObject<Theme> = { fontSize: 14, fontWeight: 700 };

const countSx: SystemStyleObject<Theme> = { ml: 0.5, fontSize: 12, fontWeight: 600, color: "text.disabled" };

const listSx: SystemStyleObject<Theme> = { mt: 1.25 };

const rowSx: SystemStyleObject<Theme> = {
  display: "grid",
  gridTemplateColumns: "18px minmax(0, 1fr)",
  gap: 1,
  fontSize: 13.5,
  lineHeight: 1.5,
  "& + &": { mt: 1 },
};
