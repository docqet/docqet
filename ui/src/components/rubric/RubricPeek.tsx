// docqet:implements capability:view-the-rubric
import { useState, type SyntheticEvent } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { STABILITY } from "../stability/stability";
import { TechnicalLink } from "../Technical";
import { KindPills } from "./KindPill";
import { DocLink } from "../indexParts";
import { outcomeDocId, type OutcomeBearing, type Rubric, type RubricExample, type RubricLevel } from "../../state";

/*
 * What the peeks of the rubric's qualities and outcomes show in their
 * sections. They're informational, read over the rubric or from a gap that
 * falls short of one, so they list what the rubric says.
 */

/* One column that never grows past the peek, so a long name is cut short rather than widening it. */
const ONE = "minmax(0, 1fr)";

const quietSx = { fontSize: 12.5, lineHeight: 1.5, color: "text.secondary" } as const;

/* Rows in a card, apart by space alone, with no lines between them. */
const rowsSx = { display: "grid", gridTemplateColumns: ONE, gap: 1.5 } as const;

/*
 * Examples, each a row with its mark in the list's tone (an idea in the
 * accent, overengineering as a warning), then its words, with the kinds of
 * software it may suit quietly under them. Without kinds, it may suit any.
 */
export function ExampleList({ examples, tone, rubric }: { examples: RubricExample[]; tone: "idea" | "warning"; rubric: Rubric }) {
  const Icon = tone === "idea" ? LightbulbOutlinedIcon : WarningAmberRoundedIcon;
  const kindName = (id: string) => rubric.kinds.find((k) => k.id === id)?.name ?? id;
  return (
    <Box component="ul" sx={rowsSx}>
      {examples.map((e) => (
        <Box component="li" key={e.text} sx={{ display: "grid", gridTemplateColumns: "16px minmax(0, 1fr)", gap: 1 }}>
          <Icon aria-hidden sx={{ fontSize: 15, mt: "2px", color: tone === "idea" ? "primary.main" : "warning.main" }} />
          <div>
            <Box sx={{ fontSize: 13, lineHeight: 1.5 }}>{e.text}</Box>
            {e.kinds.length ? (
              <Box sx={{ mt: 0.5 }}>
                <KindPills kinds={e.kinds} kindName={kindName} />
              </Box>
            ) : null}
          </div>
        </Box>
      ))}
    </Box>
  );
}

/*
 * One level's part of a quality: how much it asks, then the outcomes it
 * adds, each opening its own peek; or, where it adds none, how work on the
 * quality might look at that level, and what may be overengineering.
 */
export function LevelPart({ entry, rubric }: { entry: RubricLevel; rubric: Rubric }) {
  return (
    <Box sx={rowsSx}>
      {entry.summary ? <Box sx={quietSx}>{entry.summary}</Box> : null}
      {entry.outcomes.length ? (
        <Box component="ul" sx={[rowsSx, { gap: 1 }]}>
          {entry.outcomes.map((o) => (
            <Box component="li" key={o.id}>
              <OutcomeRow id={outcomeDocId(o.id)} name={o.name} expectation={o.expectation} />
              {o.until ? (
                <Box component="span" sx={{ display: "block", pl: "22px", fontSize: 11, fontWeight: 650, color: "primary.main" }}>
                  Through {STABILITY[o.until].name}
                </Box>
              ) : null}
            </Box>
          ))}
        </Box>
      ) : (
        <>
          <Box sx={[quietSx, { color: "text.disabled" }]}>No new outcome.</Box>
          {entry.implementation.length ? <ExampleList examples={entry.implementation} tone="idea" rubric={rubric} /> : null}
          {entry.overengineering.length ? <ExampleList examples={entry.overengineering} tone="warning" rubric={rubric} /> : null}
        </>
      )}
    </Box>
  );
}

/*
 * An outcome as a row with its icon and name, opening its peek, on one line,
 * cut short with an ellipsis where it's too long for the peek. What it
 * expects is in a tooltip, after the whole name where it's cut short.
 */
function OutcomeRow({ id, name, expectation }: { id: string; name: string; expectation: string }) {
  const [cut, setCut] = useState(false);
  const measure = (e: SyntheticEvent<HTMLElement>) => {
    const shown = e.currentTarget.querySelector("a > span:last-child");
    setCut(!!shown && shown.scrollWidth > shown.clientWidth);
  };
  return (
    <Tooltip title={cut ? `${name}: ${expectation}` : expectation} placement="top-start">
      <Box component="span" onMouseEnter={measure} onFocus={measure} sx={{ display: "flex", minWidth: 0 }}>
        <DocLink kind="outcome" id={id} name={name} sx={{ maxWidth: "100%", fontSize: 13 }} />
      </Box>
    </Tooltip>
  );
}

/* The mechanisms and components that say they meet an outcome. */
export function MetBy({ bearing }: { bearing: OutcomeBearing }) {
  return (
    <Box component="ul" sx={{ display: "grid", gridTemplateColumns: ONE, gap: 0.75, fontSize: 13 }}>
      {bearing.metBy.map((t) => (
        <li key={t.id}>
          <TechnicalLink doc={t} />
        </li>
      ))}
    </Box>
  );
}
