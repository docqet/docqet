import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { type EvidencePlace, type DocqetState } from "../../state";
import { plural } from "../names";
import { EvidenceList } from "./EvidenceList";

/*
 * Places in the code a gap or tradeoff names, with `docqet:gap` or
 * `docqet:tradeoff`, or a doc's evidence: in detail, each one's file and
 * lines, with its code to open. In short, how many.
 */
export function Places({ state, places, label, detailed = false }: { state: DocqetState; places: EvidencePlace[]; label: string; detailed?: boolean }) {
  if (!places.length) return null;
  if (!detailed) return <span>{plural(places.length, `${label} in 1 place`, `${label} in ${places.length} places`).replace(/^\d+ /, "")}</span>;
  return <EvidenceList state={state} places={places} icon={<CodeRoundedIcon sx={{ fontSize: 14 }} />} open={false} />;
}
