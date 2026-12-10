import { useState, type SyntheticEvent } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Tooltip from "@mui/material/Tooltip";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { tagSx } from "./Fields";
import { Grip } from "./Grip";
import { ReadinessMark } from "./Readiness";
import { startedOf, type DocqetState, type Persona } from "../state";

export function PersonaIcon({ size = 16 }: { size?: number }) {
  return <PersonOutlineRoundedIcon sx={{ fontSize: size, flex: "none", color: "persona.main" }} />;
}

/* A persona's picture: round, on a soft wash while it loads, or if it can't. */
const avatarSx: SystemStyleObject<Theme> = {
  flex: "none",
  display: "block",
  borderRadius: "50%",
  bgcolor: "persona.soft",
  boxShadow: (t) => `inset 0 0 0 1px ${t.vars.palette.divider}`,
};

/* A persona's picture, round, or their initials without one, centered in the same circle. Decorative: their name is always beside it. */
export function PersonaAvatar({ persona, size = 28 }: { persona: Persona; size?: number }) {
  if (!persona.image) {
    const initials = persona.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
    return (
      <Box
        component="span"
        aria-hidden
        sx={[avatarSx, { display: "grid", placeItems: "center", fontWeight: 650, lineHeight: 1, color: "persona.main", userSelect: "none" }]}
        style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
      >
        {initials}
      </Box>
    );
  }
  return <Box component="img" src={persona.image} alt="" width={size} height={size} loading="lazy" sx={avatarSx} />;
}

/* On one line, cut short with an ellipsis where it doesn't fit, with the whole of it in a tooltip then, and only then. */
function Clipped({ text, sx }: { text: string; sx: SystemStyleObject<Theme> }) {
  const [cut, setCut] = useState(false);
  const measure = (e: SyntheticEvent<HTMLElement>) => setCut(e.currentTarget.scrollWidth > e.currentTarget.clientWidth);
  return (
    <Tooltip title={cut ? text : ""} placement="top-start">
      <Box
        component="span"
        onMouseEnter={measure}
        sx={[{ minWidth: 0, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, sx]}
      >
        {text}
      </Box>
    </Tooltip>
  );
}

/*
 * A persona's job title, then their role in the software as a tag, kept apart
 * rather than run together: one under the other where room is short, as on a
 * map card, or else on one line. Each stays on one line, cut short where it
 * doesn't fit, with the whole in a tooltip. The title takes the size and
 * weight of where it's shown; the tag has its own.
 */
export function PersonaTitleRole({ persona, stacked = false }: { persona: Persona; stacked?: boolean }) {
  const { title, role } = persona;
  if (!title && !role) return null;
  return (
    <Box
      component="span"
      sx={stacked ? { display: "block", minWidth: 0 } : { display: "flex", alignItems: "center", gap: 0.75, minWidth: 0, maxWidth: "100%" }}
    >
      {title ? (
        <Clipped text={title} sx={stacked ? { display: "block", color: "text.secondary" } : { display: "block", flex: "0 1 auto", color: "text.secondary" }} />
      ) : null}
      {role ? (
        <Clipped
          text={role}
          sx={{
            ...tagSx,
            ...(stacked ? { display: "inline-block", verticalAlign: "top", mt: title ? 0.5 : 0 } : { display: "block", flex: "0 0 auto", maxWidth: "50%" }),
          }}
        />
      ) : null}
    </Box>
  );
}

/*
 * A persona on the map: their picture; their name, their job title under it,
 * and their role in the software as a tag under that, each kept apart rather
 * than run together; and at its right how ready the software is for them, as
 * a feature card has its maturity at its right. Clicking it opens the rest in
 * the side panel.
 */
export function PersonaCard({ state, persona }: { state: DocqetState; persona: Persona }) {
  const name = persona.name;
  const readiness = personaReadiness(state, persona);
  return (
    <Card
      component="article"
      aria-label={persona.name}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        py: 1.25,
        pl: 1.25,
        pr: 2,
        width: "100%",
        boxSizing: "border-box",
        "&:hover .grip": { color: "text.secondary" },
      }}
    >
      <Grip />
      <PersonaAvatar persona={persona} size={40} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box component="h3" sx={{ m: 0, typography: "subtitle1", fontWeight: 700, lineHeight: 1.3 }}>
          {name}
        </Box>
        <Box sx={{ typography: "body2", lineHeight: 1.35 }}>
          <PersonaTitleRole persona={persona} stacked />
        </Box>
      </Box>
      {startedOf(readiness) ? (
        <ReadinessMark readiness={readiness} of={{ kind: "persona", name, id: persona.id }} from={`${name} uses`} inButton bare size={24} />
      ) : null}
    </Card>
  );
}

/* How ready the software is for a persona: every capability that lists them, as the server works it out. */
export const personaReadiness = (_state: DocqetState, persona: Persona) => persona.readiness;
