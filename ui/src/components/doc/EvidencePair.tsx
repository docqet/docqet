import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import { type Capability, type DocqetState } from "../../state";
import { Count } from "../shell/layout";
import { faintSx } from "./DocPage";
import { EvidenceList } from "./EvidenceList";

type Places = Capability["evidence"]["implements"];

/* Where the code says it implements or verifies something, from its annotations: what implements it, then what verifies it, each place with its code. */
export function EvidencePair({ state, doc }: { state: DocqetState; doc: { evidence: Capability["evidence"] } }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <Side state={state} title="Implemented by" icon={<CodeRoundedIcon />} places={doc.evidence.implements} />
      <Side state={state} title="Verified by" icon={<FactCheckOutlinedIcon />} places={doc.evidence.verifies} />
    </Box>
  );
}

/* One kind of evidence: its heading and how many, then its places, or that there are none. */
function Side({ state, title, icon, places }: { state: DocqetState; title: string; icon: ReactNode; places: Places }) {
  return (
    <div>
      <Box component="h3" sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 1, fontSize: 14, fontWeight: 600 }}>
        {title}
        <Count n={places.length} />
      </Box>
      {places.length ? (
        <EvidenceList state={state} places={places} icon={icon} />
      ) : (
        <Box component="p" sx={{ ...faintSx, fontSize: 13.5 }}>
          None
        </Box>
      )}
    </div>
  );
}
