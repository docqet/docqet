import type { ReactNode } from "react";
import ApiRoundedIcon from "@mui/icons-material/ApiRounded";
import DesktopWindowsOutlinedIcon from "@mui/icons-material/DesktopWindowsOutlined";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import LanguageRoundedIcon from "@mui/icons-material/LanguageRounded";
import ScheduleRoundedIcon from "@mui/icons-material/ScheduleRounded";
import SmartphoneRoundedIcon from "@mui/icons-material/SmartphoneRounded";
import TerminalRoundedIcon from "@mui/icons-material/TerminalRounded";
import Box from "@mui/material/Box";

/* Each kind of software the rubric's examples name, by its ID, as an icon. A kind the rubric adds later shows by name alone. */
const KIND_ICONS: Record<string, ReactNode> = {
  "web-app": <LanguageRoundedIcon />,
  "mobile-app": <SmartphoneRoundedIcon />,
  "desktop-app": <DesktopWindowsOutlinedIcon />,
  "http-api": <ApiRoundedIcon />,
  cli: <TerminalRoundedIcon />,
  "background-job": <ScheduleRoundedIcon />,
  library: <Inventory2OutlinedIcon />,
};

/* A kind of software's icon, sized by whatever holds it, or nothing for a kind without one. */
export const KindIcon = ({ id }: { id: string }) => <>{KIND_ICONS[id] ?? null}</>;

/* A kind of software an example may suit, as a small soft pill: its icon, then its name. */
export function KindPill({ id, name }: { id: string; name: string }) {
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: "4px",
        height: 20,
        px: "8px",
        fontSize: 11.5,
        fontWeight: 600,
        lineHeight: 1,
        whiteSpace: "nowrap",
        color: "text.secondary",
        bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 6%, transparent)`,
        border: 1,
        borderColor: "divider",
        borderRadius: 999,
        "& svg": { fontSize: 13, color: "text.secondary" },
      }}
    >
      <KindIcon id={id} />
      {name}
    </Box>
  );
}

/* The kinds an example may suit, as a row of pills. */
export function KindPills({ kinds, kindName }: { kinds: string[]; kindName: (id: string) => string }) {
  if (!kinds.length) return null;
  return (
    <Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
      {kinds.map((k) => (
        <KindPill key={k} id={k} name={kindName(k)} />
      ))}
    </Box>
  );
}
