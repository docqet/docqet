import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { CodePlace } from "../code/CodePlace";
import type { DocqetState, EvidencePlace } from "../../state";

/*
 * Places in the code, each a card with its file and lines and its code, read
 * from the working tree or the repository, never from what the server holds.
 * `open` shows each one's code straight away; a narrow rail leaves it to be
 * asked for.
 */
export function EvidenceList({ state, places, icon, open = true }: { state: DocqetState; places: EvidencePlace[]; icon: ReactNode; open?: boolean }) {
  return (
    <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: open ? 1.5 : 1 }}>
      {places.map((p) => (
        <CodePlace key={`${p.project}:${p.file}:${p.line}:${p.scope?.join() ?? ""}`} state={state} place={p} icon={icon} open={open} />
      ))}
    </Box>
  );
}
