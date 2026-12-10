import StraightenRoundedIcon from "@mui/icons-material/StraightenRounded";
import type { ReactNode } from "react";
import { KindIcon } from "../indexParts";
import { LeftMark } from "../left/LeftMark";
import type { TermRef } from "../../guide";
import type { DocKind } from "../../routes";

/* The kind of doc a word names, whose mark it carries. */
const KIND_OF_TERM: Partial<Record<string, DocKind>> = {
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
  decision: "decision",
  quality: "quality",
  outcome: "outcome",
};

const ICON_SIZE = 18;

/* A word's mark, the same as wherever the thing it names is shown, or null for a word that names no thing with one. */
export function termIcon(ref: TermRef): ReactNode {
  const kind = KIND_OF_TERM[ref];
  if (kind) return <KindIcon kind={kind} size={ICON_SIZE} />;
  if (ref === "product-or-technical/product") return <LeftMark kind="product-gap" size={ICON_SIZE} decorative />;
  if (ref === "product-or-technical/technical") return <LeftMark kind="technical-gap" size={ICON_SIZE} decorative />;
  if (ref === "rubric") return <StraightenRoundedIcon sx={{ fontSize: ICON_SIZE, flex: "none", color: "text.secondary" }} />;
  return null;
}
