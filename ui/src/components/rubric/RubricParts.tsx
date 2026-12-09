import type { ReactNode } from "react";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { DetailsPopover } from "../popovers/DetailsPopover";
import { PillCard } from "../popovers/PillCard";
import { KindPills } from "./KindPill";
import { docHref, sectionHref } from "../../routes";
import { outcomeDocId, type ExpectedOutcome, type Level, type Rubric, type RubricExample } from "../../state";

/*
 * What the rubric's pages and a capability's Stability tab share: where the
 * rubric's page is, what the rubric is and isn't, and how meeting an outcome
 * might look and what may be overengineering, as pills whose popovers hold
 * the examples.
 */

/*
 * The rubric's page, showing what a level expects of every quality, such as
 * `/rubric?level=alpha`, or where a capability stands on every outcome, as
 * `/rubric?capability=room-booking`.
 */
export const rubricHref = ({ level, capability }: { level?: Level | null; capability?: string | null } = {}) => sectionHref("rubric", { level, capability });

/* What the rubric is and isn't, over it. */
export function GuidelineNote() {
  return (
    <Box
      component="aside"
      sx={{
        mb: 2.25,
        px: 1.75,
        py: 1.25,
        maxWidth: 820,
        fontSize: 13,
        lineHeight: 1.55,
        color: "text.secondary",
        bgcolor: "surface.accentSoft",
        borderLeft: 2,
        borderColor: "primary.main",
        borderRadius: "0 8px 8px 0",
        "& strong": { color: "text.primary" },
      }}
    >
      <strong>A guideline, not a gate.</strong> It gives a level the same meaning for everyone, and doesn't replace engineering judgment: what an outcome takes,
      and whether it applies at all, depends on the software, who uses it and the circumstances. An outcome that applies is met, not applicable, or written down
      as a gap or tradeoff, GA included.
    </Box>
  );
}

const IMPLEMENTATION_INFO =
  "Examples of ways this outcome might be met, to help judge how to meet it at this level, or whether to at all. None is required, and other ways may fit better. Tags indicate the kinds of software each may suit.";

const OVERENGINEERING_INFO =
  "Examples of work that may be overengineering at this level. It may be in scope at another level, or never needed for the project at all. Use them to judge where this level's work stops.";

/* Implementation, shown as how meeting it might look, and what may be overengineering: a pill for each, whose popover holds the list. Empty lists are left out. */
export function Guidance({ implementation, overengineering, rubric }: { implementation: RubricExample[]; overengineering: RubricExample[]; rubric: Rubric }) {
  if (!implementation.length && !overengineering.length) return null;
  const kindName = (id: string) => rubric.kinds.find((k) => k.id === id)?.name ?? id;
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", mt: 0.5 }}>
      {implementation.length ? (
        <Pill kind="implementation" icon={<LightbulbOutlinedIcon sx={{ fontSize: 15 }} />} label="How it might look" count={implementation.length}>
          <PillCard label="How it might look" info={IMPLEMENTATION_INFO} listLabel="Examples">
            <ExampleList list={implementation} kindName={kindName} />
          </PillCard>
        </Pill>
      ) : null}
      {overengineering.length ? (
        <Pill kind="overengineering" icon={<WarningAmberRoundedIcon sx={{ fontSize: 15 }} />} label="Overengineering" count={overengineering.length}>
          <PillCard label="Overengineering" info={OVERENGINEERING_INFO} listLabel="Examples">
            <ExampleList list={overengineering} kindName={kindName} />
          </PillCard>
        </Pill>
      ) : null}
    </Box>
  );
}

/* A list of examples, each with a tag for each kind of software it may suit. Without tags, it may suit any kind. */
function ExampleList({ list, kindName }: { list: RubricExample[]; kindName: (id: string) => string }) {
  return (
    <Box component="ul" sx={{ pl: 2, listStyle: "disc", "& > li + li": { mt: 0.75 }, "& > li::marker": { color: "text.disabled" } }}>
      {list.map((e) => (
        <li key={e.text}>
          {e.text}
          {e.kinds.length ? (
            <Box component="span" sx={{ display: "block", mt: 0.5 }}>
              <KindPills kinds={e.kinds} kindName={kindName} />
            </Box>
          ) : null}
        </li>
      ))}
    </Box>
  );
}

/* A visible focus ring, in the accent. */
export const focusSx: SystemStyleObject<Theme> = { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "2px", borderRadius: "3px" };

/* Each pill's icon in its kind's tone: an idea in the accent, overengineering as a warning, and what it builds on faint. */
const PILL_TONES = { implementation: "primary.main", overengineering: "warning.main", "builds-on": "text.disabled" } as const;

/* A link-like trigger, with an icon in its kind's tone, a label and a count, that opens its popover on hover, focus or tap. */
export function Pill({
  kind,
  icon,
  label,
  count,
  children,
}: {
  kind: keyof typeof PILL_TONES;
  icon: ReactNode;
  label: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <DetailsPopover title={children}>
      <Box
        component="button"
        type="button"
        sx={{
          display: "inline-flex",
          flex: "none",
          alignItems: "center",
          gap: "5px",
          py: "1px",
          px: 0,
          font: "inherit",
          fontSize: 12,
          color: "text.secondary",
          bgcolor: "transparent",
          border: 0,
          cursor: "help",
          "& > svg": { color: PILL_TONES[kind] },
          "&:hover > span:first-of-type, &:focus-visible > span:first-of-type": { color: "text.primary" },
          "&:focus-visible": focusSx,
        }}
      >
        {icon}
        <Box
          component="span"
          sx={{ textDecoration: "underline dotted", textDecorationColor: (t) => t.vars.palette.surface.borderStrong, textUnderlineOffset: "3px" }}
        >
          {label}
        </Box>
        <Box
          component="span"
          sx={{
            minWidth: 16,
            px: 0.5,
            fontSize: 10.5,
            fontWeight: 650,
            lineHeight: "15px",
            textAlign: "center",
            color: "text.secondary",
            bgcolor: "surface.accentSoft",
            borderRadius: 999,
          }}
        >
          {count}
        </Box>
      </Box>
    </DetailsPopover>
  );
}

/* An outcome's name, linking to its page, then what it expects, which is what it's judged by. */
export function OutcomeText({ outcome }: { outcome: ExpectedOutcome }) {
  return (
    <>
      <Box
        component="a"
        href={docHref("outcome", outcomeDocId(outcome.id))}
        sx={{ fontWeight: 600, color: "inherit", textDecoration: "none", "&:hover": { color: "primary.main", textDecoration: "underline" } }}
      >
        {outcome.name}
      </Box>
      <Box sx={{ mt: 0.25, fontSize: 12.5, lineHeight: 1.5, color: "text.secondary" }}>{outcome.expectation}</Box>
    </>
  );
}
