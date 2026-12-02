// docqet:implements capability:view-the-rubric
import { useEffect, useState } from "react";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Box from "@mui/material/Box";
import Switch from "@mui/material/Switch";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { NoPopovers } from "../../components/popovers/DetailsPopover";
import { PillCard } from "../../components/popovers/PillCard";
import { STABILITY, STABILITY_LEVEL_IDS, type StabilityLevelId } from "../../components/stability/stability";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { plural } from "../../components/names";
import { Empty, PageHeader, View } from "../../components/shell/layout";
import { GuidelineNote, Guidance, Pill, QualityName, countsAt, rubricAt } from "../../components/rubric/RubricParts";
import { navigate, param, withParam } from "../../routes";
import type { DocqetState, Level } from "../../state";

/*
 * What each stability level means, and what the stability rubric expects at
 * it: pick a level, as `?view=rubric&level=alpha`, to see how dependable it
 * is, then each quality's outcomes at it, with how meeting each might look
 * and what may be overengineering. A quality is anchored by its ID, as
 * `#security`, so anything can link to it. A capability's page shows where
 * it stands against its own level, and links here for the rest.
 */
export default function RubricPage({ state }: { state: DocqetState }) {
  const rubric = state.rubric;
  const asked = param("level");
  const level: Level = (STABILITY_LEVEL_IDS as readonly string[]).includes(asked ?? "") ? (asked as Level) : "prototype";
  const sections = rubric ? rubricAt(rubric, level) : [];
  /* Opening at a quality with nothing expected at the level shows those too, so it's there to scroll to. */
  const [showAll, setShowAll] = useState(() => sections.some((s) => !s.expected.length && `#${s.quality.id}` === window.location.hash));

  /* Open at the quality the address names, such as #security. */
  useEffect(() => {
    const at = window.location.hash.slice(1);
    if (at) document.getElementById(decodeURIComponent(at))?.scrollIntoView();
  }, []);

  const lede = "What each stability level means, and what it generally expects of a capability, quality by quality.";
  if (!rubric) {
    return (
      <View title="Stability rubric">
        <PageHeader title="Stability rubric" lede={lede} />
        <Empty>None of the projects showing has the rubric.</Empty>
      </View>
    );
  }

  const empty = sections.filter((s) => !s.expected.length).length;
  const shown = showAll ? sections : sections.filter((s) => s.expected.length);
  const name = STABILITY[level].name;

  return (
    <View title="Stability rubric">
      <PageHeader title="Stability rubric" lede={lede} />
      <GuidelineNote />

      <Box component="p" id="rubric-level" sx={{ mb: 1, typography: "overline", color: "text.disabled" }}>
        Pick a stability level
      </Box>
      <Box
        role="radiogroup"
        aria-labelledby="rubric-level"
        sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: 1 }}
      >
        {STABILITY_LEVEL_IDS.map((id) => {
          const counts = countsAt(rubric, id);
          return (
            <Box
              component="button"
              key={id}
              type="button"
              role="radio"
              aria-checked={id === level}
              onClick={() => navigate(withParam("level", id), true)}
              sx={levelSx}
            >
              {/* A choice, so its level opens no popover over it. */}
              <NoPopovers>
                <StabilityMark level={id} focusable={false} />
              </NoPopovers>
              <Box component="span" sx={{ fontSize: 12, lineHeight: 1.45, color: "text.secondary" }}>
                {plural(counts.qualities, "quality", "qualities")}
                <br />
                {plural(counts.outcomes, "expected outcome", "expected outcomes")}
              </Box>
            </Box>
          );
        })}
      </Box>
      <Box component="p" sx={{ mt: 1, fontSize: 12.5, color: "text.disabled" }}>
        A draft is a placeholder for an idea, declared and not started. It has no level, so it claims nothing here.
      </Box>

      <LevelMeaning level={level} />

      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "6px 16px", mt: 3, mb: 0.75 }}>
        <Box component="h2" sx={{ fontSize: 18, letterSpacing: "-0.01em" }}>
          What {name} expects
        </Box>
        {empty ? (
          <Box component="label" sx={{ display: "inline-flex", alignItems: "center", gap: "2px", fontSize: 12.5, color: "text.secondary", cursor: "pointer" }}>
            <Switch size="small" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
            Show {plural(empty, "quality", "qualities")} with nothing expected
          </Box>
        ) : null}
      </Box>

      <div>
        {shown.map(({ quality, expected, buildsOn }) => {
          const entry = quality.levels.find((l) => l.level === level)!;
          return (
            <Box component="section" key={quality.id} id={quality.id} sx={{ pt: 2, pb: 1.75, borderTop: 1, borderColor: "divider", scrollMarginTop: 16 }}>
              <Box component="header" sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 1.5, mb: 1.25 }}>
                <div>
                  <Box component="h3" sx={{ fontSize: 14.5, fontWeight: 700 }}>
                    <QualityName quality={quality} />
                  </Box>
                  <Box component="p" sx={{ mt: "2px", fontSize: 12.5, color: "text.secondary" }}>
                    {quality.question}
                  </Box>
                </div>
                {buildsOn.length ? (
                  <Pill kind="builds-on" icon={<LayersOutlinedIcon sx={{ fontSize: 15 }} />} label="Builds on" count={buildsOn.length}>
                    <PillCard label="Builds on" info={BUILDS_ON_INFO} listLabel="Still expected">
                      <ul>
                        {buildsOn.map((o) => (
                          <Box
                            component="li"
                            key={o.id}
                            sx={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", alignItems: "start", gap: 1, "& + &": { mt: "7px" } }}
                          >
                            <StabilityMark level={o.level} statement={false} focusable={false} />
                            <span>{o.text}</span>
                          </Box>
                        ))}
                      </ul>
                    </PillCard>
                  </Pill>
                ) : null}
              </Box>
              {expected.length ? (
                <Box component="ul" sx={{ pl: 2.25, listStyle: "disc", "& > li::marker": { color: "text.disabled" } }}>
                  {expected.map((o) => (
                    <Box component="li" key={o.id} sx={{ fontSize: 13.5, lineHeight: 1.5, "& + &": { mt: 1.5 } }}>
                      {o.until && o.until !== o.level ? (
                        <Box component="p" sx={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "primary.main" }}>
                          From {STABILITY[o.level].name} through {STABILITY[o.until].name}
                        </Box>
                      ) : null}
                      <p>{o.text}</p>
                      <Guidance implementation={o.implementation} overengineering={o.overengineering} rubric={rubric} />
                    </Box>
                  ))}
                </Box>
              ) : (
                <>
                  <Box component="p" sx={{ fontSize: 13, color: "text.disabled" }}>
                    {entry.summary ?? `${buildsOn.length ? "Nothing new expected" : "Nothing expected"} at ${name}.`}
                  </Box>
                  <Guidance implementation={entry.implementation} overengineering={entry.overengineering} rubric={rubric} />
                </>
              )}
            </Box>
          );
        })}
      </div>
    </View>
  );
}

const BUILDS_ON_INFO = "Outcomes expected at lower levels. They still apply at this one, so this level adds to them rather than replacing them.";

/* How dependable a level is: what it says, then what changes and bugs to expect, and what it means for using it and building on it. */
function LevelMeaning({ level }: { level: StabilityLevelId }) {
  const l = STABILITY[level];
  return (
    <Box component="section" aria-label={`What ${l.name} means`} sx={meaningSx}>
      <Box component="h2" sx={{ mb: 0.75, fontSize: 15 }}>
        <StabilityMark level={level} size="extra-long" statement={false} />
      </Box>
      <Box component="p" sx={{ maxWidth: 760 }}>
        {l.summary}
      </Box>
      <Box component="dl" sx={meaningListSx}>
        <dt>Changes</dt>
        <dd>{l.changes}</dd>
        <dt>Bugs</dt>
        <dd>{l.bugs}</dd>
        <dt>Using it</dt>
        <dd>{l.forUsers}</dd>
        <dt>Building on it</dt>
        <dd>{l.forEngineers}</dd>
      </Box>
    </Box>
  );
}

const meaningSx: SystemStyleObject<Theme> = {
  mt: 2,
  px: 2,
  py: 1.75,
  fontSize: 13.5,
  lineHeight: 1.55,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
};

const meaningListSx: SystemStyleObject<Theme> = {
  display: "grid",
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "120px minmax(0, 1fr)" },
  gap: { xs: "2px", sm: "6px 12px" },
  mt: 1.25,
  mb: 0,
  fontSize: 13,
  lineHeight: 1.55,
  "& > dt": { pt: "3px", typography: "overline", lineHeight: "inherit", color: "text.disabled" },
  "& > dd": { m: 0, mb: { xs: 1.25, sm: 0 } },
};

/* A level to pick: a card that lights in the accent's soft fill on hover, and is ringed in the accent when picked. */
const levelSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  gap: 1,
  px: 1.5,
  py: 1.25,
  font: "inherit",
  textAlign: "left",
  color: "text.primary",
  bgcolor: "transparent",
  border: 1,
  borderColor: "divider",
  borderRadius: "8px",
  cursor: "pointer",
  "&:hover": { borderColor: "surface.borderStrong", bgcolor: "surface.accentSoft" },
  "&[aria-checked=true]": { borderColor: "primary.main", boxShadow: (t) => t.vars.palette.lit.ring },
  "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "2px" },
};
