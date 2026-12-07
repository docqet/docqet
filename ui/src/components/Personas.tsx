import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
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

/* A persona's name, and under it their job title and role in the software, whichever they have: "Founder · Client Admin". */
export function personaNameAndRole(persona: Persona): { name: string; role: string | null } {
  const under = [persona.title, persona.role].filter(Boolean).join(" · ");
  return { name: persona.name, role: under || null };
}

/* A persona on the map: their picture, name and role, and at its right how ready the software is for them, as a feature card has its maturity at its right. Clicking it opens the rest in the side panel. */
export function PersonaCard({ state, persona }: { state: DocqetState; persona: Persona }) {
  const { name, role } = personaNameAndRole(persona);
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
        {role ? <Box sx={{ typography: "body2", color: "text.secondary", lineHeight: 1.35 }}>{role}</Box> : null}
      </Box>
      {startedOf(readiness) ? <ReadinessMark readiness={readiness} of={`Readiness for ${name}`} inButton bare size={24} /> : null}
    </Card>
  );
}

/* How ready the software is for a persona: every capability that lists them, as the server works it out. */
export const personaReadiness = (_state: DocqetState, persona: Persona) => persona.readiness;
