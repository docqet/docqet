// docqet:implements capability:view-the-rubric
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { plural } from "../../components/names";
import { Empty, PageHeader, View } from "../../components/shell/layout";
import { GuidelineNote } from "../../components/rubric/RubricParts";
import { STABILITY, STABILITY_LEVEL_IDS, type StabilityLevelId } from "../../components/stability/stability";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { OUTCOME_STANDING_WORDS, StandingMark, type Standing } from "../../components/standing/StandingMark";
import { docHref, navigate, panelsOf, param, peekRef, withParam } from "../../routes";
import { find, outcomeDocId, type Capability, type DocqetState, type Level, type RubricQuality } from "../../state";
import { CapabilitySelect } from "./CapabilitySelect";

/*
 * The stability rubric, on one page: a grid of its qualities, a row each,
 * by its levels, a column each, every cell holding the outcomes that level
 * first expects of that quality. It reads as a reference, the same for
 * every project. A quality or an outcome opens in a peek over it, so the
 * grid stays as it is. A level's head shows what it expects across every
 * quality, shading the levels it includes, as `?level=beta`. Choosing a
 * capability, as `?capability=room-booking`, marks where it stands on every
 * outcome and shades the levels its own includes, so it shows where it
 * falls short.
 */
export default function RubricPage({ state }: { state: DocqetState }) {
  const rubric = state.rubric;
  const capability = find(state.capabilities, param("capability") ?? "") ?? null;
  const level = asLevel(param("level"));
  const upTo: Level | null = level ?? capability?.stability ?? null;
  /* What the peeks over it show, to mark it in the grid. */
  const peeked = new Set(panelsOf(window.location.search).map((p) => peekRef(p.path.at(-1)!)));

  const lede =
    "What does each stability level expect of each quality? Open a quality or an outcome to read it, a level to see what it expects of every quality, or choose a capability to see where it stands.";
  if (!rubric) {
    return (
      <View title="Stability rubric">
        <PageHeader title="Stability rubric" lede={lede} />
        <Empty>None of the projects showing has the rubric.</Empty>
      </View>
    );
  }

  const choices = state.capabilities.filter((c) => c.stability !== null).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <View title="Stability rubric" wide>
      <Box sx={{ maxWidth: 1280, mx: "auto" }}>
        <PageHeader title="Stability rubric" lede={lede} />
        <GuidelineNote />
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 16px", mb: 2 }}>
          <CapabilitySelect capabilities={choices} value={capability} onChange={(c) => navigate(withParam("capability", c?.id ?? null))} />
          {capability?.stability ? <CapabilityStanding state={state} capability={capability} /> : null}
        </Box>
        {level ? <LevelBand state={state} level={level} /> : null}
        <Grid qualities={rubric.qualities} capability={capability} upTo={upTo} level={level} peeked={peeked} />
      </Box>
    </View>
  );
}

const asLevel = (v: string | null): Level | null => (v && (STABILITY_LEVEL_IDS as readonly string[]).includes(v) ? (v as StabilityLevelId) : null);

/* Where a capability stands on an outcome, by its reference: not expected where its level doesn't expect it. */
const standingIn = (capability: Capability, ref: string): Standing => capability.outcomes[ref]?.standing ?? "not-expected";

/* How the capability chosen stands: its name, opening its Stability tab, its level, and how many of the outcomes its level expects it meets. */
function CapabilityStanding({ state, capability }: { state: DocqetState; capability: Capability }) {
  const standings = state.outcomes.map((o) => standingIn(capability, o.outcome.id)).filter((s) => s !== "not-expected");
  const met = standings.filter((s) => s === "evidence" || s === "trust").length;
  const notMet = standings.filter((s) => s === "gap" || s === "dependency").length;
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px", fontSize: 13, color: "text.secondary" }}>
      <a href={docHref("capability", capability.id, "stability")}>{capability.name}</a>
      {capability.stability ? <StabilityMark level={capability.stability} size="short" statement={false} /> : null}
      <span>
        {met} of {plural(standings.length, "outcome", "outcomes")} met
        {notMet ? (
          <Box component="span" sx={{ color: "warning.main", fontWeight: 600 }}>
            , {notMet} not
          </Box>
        ) : null}
      </span>
    </Box>
  );
}

/*
 * What a level expects across every quality, over the grid while it's
 * chosen: what the level means, and how many outcomes it expects in all,
 * those it adds and those it keeps from the levels below.
 */
function LevelBand({ state, level }: { state: DocqetState; level: Level }) {
  const at = STABILITY_LEVEL_IDS.indexOf(level);
  const expected = state.outcomes.filter(({ outcome: o }) => {
    const from = STABILITY_LEVEL_IDS.indexOf(o.level);
    return from <= at && (o.until === null || STABILITY_LEVEL_IDS.indexOf(o.until) >= at);
  });
  const adds = expected.filter((o) => o.outcome.level === level).length;
  return (
    <Box
      component="section"
      aria-label={`What ${STABILITY[level].name} expects`}
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "flex-start",
        gap: "6px 16px",
        mb: 2,
        px: 1.75,
        py: 1.25,
        border: 1,
        borderColor: "divider",
        borderRadius: "10px",
        bgcolor: "surface.accentSoft",
      }}
    >
      <StabilityMark level={level} statement={false} />
      <Box sx={{ flex: "1 1 320px", fontSize: 13, lineHeight: 1.55 }}>
        {STABILITY[level].summary}{" "}
        <Box component="span" sx={{ color: "text.secondary" }}>
          It expects {plural(expected.length, "outcome", "outcomes")}: {adds} new, and {expected.length - adds} kept from the levels below it, shaded.
        </Box>
      </Box>
      <Box component="a" data-navigate href={withParam("level", null)} sx={{ fontSize: 13 }}>
        Clear
      </Box>
    </Box>
  );
}

const QUALITY_COLUMN = 210;

/*
 * The grid: a header row of levels, each showing what it expects; then a
 * row per quality, its name opening its peek, and a cell per level, each
 * outcome there opening its own. On a phone each quality stacks its
 * levels, each cell naming its own.
 */
function Grid({
  qualities,
  capability,
  upTo,
  level,
  peeked,
}: {
  qualities: RubricQuality[];
  capability: Capability | null;
  upTo: Level | null;
  level: Level | null;
  peeked: Set<string>;
}) {
  const included = (l: Level) => upTo !== null && STABILITY_LEVEL_IDS.indexOf(l) <= STABILITY_LEVEL_IDS.indexOf(upTo);
  return (
    <Box
      role="table"
      aria-label="The stability rubric: each quality by each level"
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: `${QUALITY_COLUMN}px repeat(4, minmax(0, 1fr))` },
        border: 1,
        borderColor: "divider",
        borderRadius: "10px",
        overflow: "hidden",
        bgcolor: "background.paper",
      }}
    >
      <Box role="row" sx={{ display: { xs: "none", md: "contents" } }}>
        <Box role="columnheader" sx={[headSx, { px: 1.75, py: 1, borderRight: 1, borderColor: "divider" }]}>
          Quality
        </Box>
        {STABILITY_LEVEL_IDS.map((l) => (
          <Box role="columnheader" key={l} sx={[headSx, included(l) && includedSx]}>
            <Box
              component="a"
              data-navigate
              href={withParam("level", level === l ? null : l)}
              aria-label={`What ${STABILITY[l].name} expects`}
              aria-current={level === l ? "true" : undefined}
              sx={[blockLinkSx, { display: "flex", alignItems: "center", width: "100%", height: "100%", px: 1.5, py: 1 }]}
            >
              <StabilityMark level={l} statement={false} focusable={false} />
            </Box>
          </Box>
        ))}
      </Box>
      {qualities.map((q) => (
        <Box role="row" key={q.id} sx={{ display: "contents" }}>
          <Box role="rowheader" sx={[cellSx, { borderRight: { md: 1 }, borderColor: { md: "divider" } }]}>
            <Box
              component="a"
              href={docHref("quality", q.id)}
              aria-current={peeked.has(`quality:${q.id}`) ? "true" : undefined}
              sx={[blockLinkSx, { display: "block", height: "100%", px: 1.75, py: 1.5 }]}
            >
              <Box sx={{ fontSize: 14, fontWeight: 650 }}>{q.name}</Box>
              <Box sx={{ mt: 0.25, fontSize: 12, lineHeight: 1.45, color: "text.secondary" }}>{q.question}</Box>
            </Box>
          </Box>
          {STABILITY_LEVEL_IDS.map((l) => (
            <Cell key={l} quality={q} level={l} capability={capability} included={included(l)} peeked={peeked} />
          ))}
        </Box>
      ))}
    </Box>
  );
}

/*
 * One quality at one level: the outcomes it first expects there, each
 * opening its peek, with where the capability chosen stands on it, if one
 * is; or, where it expects nothing new, how much it asks, quietly.
 */
function Cell({
  quality,
  level,
  capability,
  included,
  peeked,
}: {
  quality: RubricQuality;
  level: Level;
  capability: Capability | null;
  included: boolean;
  peeked: Set<string>;
}) {
  const entry = quality.levels.find((e) => e.level === level);
  const outcomes = entry?.outcomes ?? [];
  return (
    <Box role="cell" aria-label={`${quality.name} at ${STABILITY[level].name}`} sx={[cellSx, included && includedSx, { p: 0.75 }]}>
      <Box sx={{ display: { xs: "block", md: "none" }, px: 0.75, pt: 0.5, pb: 0.25 }}>
        <StabilityMark level={level} size="short" statement={false} focusable={false} />
      </Box>
      {outcomes.length ? (
        <Box component="ul" sx={{ display: "grid", gap: "2px" }}>
          {outcomes.map((o) => {
            const s = capability ? standingIn(capability, o.id) : null;
            const id = outcomeDocId(o.id);
            return (
              <li key={o.id}>
                <Box
                  component="a"
                  href={docHref("outcome", id)}
                  aria-current={peeked.has(`outcome:${id}`) ? "true" : undefined}
                  sx={[
                    blockLinkSx,
                    {
                      display: "grid",
                      gridTemplateColumns: s ? "16px minmax(0, 1fr)" : "minmax(0, 1fr)",
                      gap: 0.75,
                      px: 0.75,
                      py: 0.5,
                      borderRadius: "6px",
                      fontSize: 13,
                      lineHeight: 1.45,
                      color: s === "not-expected" ? "text.secondary" : "text.primary",
                    },
                  ]}
                >
                  {s ? <StandingMark standing={s} label={OUTCOME_STANDING_WORDS[s]} /> : null}
                  <span>
                    {o.text}
                    {o.until ? (
                      <Box component="span" sx={{ ml: 0.75, fontSize: 11, fontWeight: 650, color: "primary.main", whiteSpace: "nowrap" }}>
                        Through {STABILITY[o.until].name}
                      </Box>
                    ) : null}
                  </span>
                </Box>
              </li>
            );
          })}
        </Box>
      ) : (
        <Box sx={{ px: 0.75, py: 0.5 }}>
          <Box sx={{ fontSize: 12.5, color: "text.disabled" }}>Nothing new</Box>
          {entry?.summary ? <Box sx={{ mt: 0.25, fontSize: 12, lineHeight: 1.45, color: "text.secondary" }}>{entry.summary}</Box> : null}
        </Box>
      )}
    </Box>
  );
}

const headSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  fontSize: 12,
  fontWeight: 650,
  color: "text.secondary",
  bgcolor: "background.default",
  borderBottom: 1,
  borderColor: "divider",
};

const cellSx: SystemStyleObject<Theme> = { borderBottom: 1, borderColor: "divider" };

/* A link that fills its place: its text as it is, a tint on hover, and ringed in the accent while a peek shows it. */
const blockLinkSx: SystemStyleObject<Theme> = {
  color: "inherit",
  textDecoration: "none",
  "&:hover": { bgcolor: "action.hover" },
  "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "-2px" },
  "&[aria-current=true]": { boxShadow: (t) => `inset 0 0 0 2px ${t.vars.palette.primary.main}` },
};

/* A level the level chosen, or the capability's own, includes. */
const includedSx: SystemStyleObject<Theme> = { bgcolor: "surface.accentSoft" };
