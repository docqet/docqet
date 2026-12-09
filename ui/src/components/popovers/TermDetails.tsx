import Box from "@mui/material/Box";
import StraightenRoundedIcon from "@mui/icons-material/StraightenRounded";
import type { ReactNode } from "react";
import { DetailsCard, DetailsEyebrow } from "./DetailsPopover";
import { TERMS, type TermId } from "../term/terms";
import { KindIcon } from "../indexParts";
import { LeftMark } from "../left/LeftMark";
import type { DocKind } from "../../routes";

/* The kind of doc a word names, whose mark it carries. */
const KIND_OF_TERM: Partial<Record<TermId, DocKind>> = {
  area: "area",
  feature: "feature",
  capability: "capability",
  rule: "rule",
  concept: "concept",
  persona: "persona",
  problem: "problem",
  constraint: "constraint",
  initiative: "initiative",
  mechanism: "mechanism",
  component: "component",
  gap: "gap",
  tradeoff: "tradeoff",
  "open-decision": "decision",
  quality: "quality",
  outcome: "outcome",
};

const ICON_SIZE = 18;

/* A word's mark, the same as wherever the thing it names is shown, or null for a word that names no thing with one. */
function termIcon(id: TermId): ReactNode {
  const kind = KIND_OF_TERM[id];
  if (kind) return <KindIcon kind={kind} size={ICON_SIZE} />;
  if (id === "product-gap" || id === "technical-gap") return <LeftMark kind={id} size={ICON_SIZE} decorative />;
  if (id === "rubric") return <StraightenRoundedIcon sx={{ fontSize: ICON_SIZE, flex: "none", color: "text.secondary" }} />;
  return null;
}

/* What one of Docqet's words means: what it's part of, if anything, its mark and name, what it is, and an example. The content of Term's popover. */
export function TermDetails({ id }: { id: TermId }) {
  const { within, name, means, more } = TERMS[id];
  const icon = termIcon(id);
  return (
    <DetailsCard card>
      <DetailsEyebrow>What&rsquo;s this?</DetailsEyebrow>
      {within ? <Box sx={{ mt: 0.5, fontSize: "0.92em", fontWeight: 600, color: "text.secondary" }}>{within}</Box> : null}
      <Box sx={{ mt: within ? 0.25 : 0.5, display: "flex", alignItems: "center", gap: 1, fontSize: "1.12em", fontWeight: 700, lineHeight: 1.3 }}>
        {icon ? (
          <Box component="span" aria-hidden sx={{ display: "inline-flex", flex: "none" }}>
            {icon}
          </Box>
        ) : null}
        {name}
      </Box>
      <Box sx={{ mt: 1 }}>{means}</Box>
      {more ? <Box sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: "divider", fontSize: "0.92em", color: "text.secondary" }}>{more}</Box> : null}
    </DetailsCard>
  );
}
