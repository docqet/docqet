// docqet:implements capability:problems
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { ConstraintIcon } from "../../../components/names";
import { type RelatedItem } from "../../../components/doc/Related";
import { docHref } from "../../../routes";
import { find, technicalDoc, type DocqetState, type Evidence, type Problem } from "../../../state";

/*
 * The constraints a problem is subject to, its own and those that apply to
 * its whole project or product, as the rail lists them, each with a mark
 * saying how it's kept. A tick only when something keeping to it has
 * evidence, code annotated as implementing or verifying it; a dash when
 * something says it keeps to it, but nothing shows it yet; a warning when
 * nothing solving it respects it, since the solution may break it without
 * anyone having said otherwise. The mark's tooltip says which, naming what
 * keeps to it.
 */
export const relatedSubjectTo = (state: DocqetState, problem: Problem): RelatedItem[] =>
  problem.constraints.map(({ constraint, broad, respectedBy, unaddressed }) => {
    const found = find(state.constraints, constraint);
    /* One that applies to everything, respected only elsewhere, is kept by whatever respects it. */
    const elsewhere = !unaddressed && !respectedBy.length;
    const keepers = (elsewhere ? (found?.respectedBy ?? []) : respectedBy).flatMap((ref) => keeperOf(state, ref) ?? []);
    const kept: Kept = unaddressed ? "nothing" : keepers.some((k) => k.places) ? "evidence" : "said";
    return {
      key: constraint,
      href: docHref("constraint", constraint),
      icon: <ConstraintIcon size={15} />,
      name: found?.name ?? constraint,
      after: <KeptMark kept={kept} said={keptText(kept, broad, elsewhere, keepers)} />,
    };
  });

/* How a constraint is kept: with evidence, only by what says so, or not at all. */
type Kept = "evidence" | "said" | "nothing";

/* Something that respects a constraint: its name, what kind of doc it is, and how many places are its evidence. */
type Keeper = { name: string; kind: string; places: number };

const places = (evidence: Evidence) => evidence.implements.length + evidence.verifies.length;

/* What a reference that respects a constraint names, or null when it isn't showing. */
function keeperOf(state: DocqetState, ref: string): Keeper | null {
  const kind = ref.slice(0, ref.indexOf(":"));
  const id = ref.slice(ref.indexOf(":") + 1);
  const doc = kind === "rule" ? find(state.rules, id) : kind === "capability" ? find(state.capabilities, id) : technicalDoc(state, ref);
  return doc ? { name: doc.name, kind, places: places(doc.evidence) } : null;
}

/* At most this many keepers are named in a mark's tooltip. */
const NAMED = 3;

/* Whether what solves a problem keeps to one of its constraints, in a few words, naming what keeps to it. */
function keptText(kept: Kept, broad: boolean, elsewhere: boolean, keepers: Keeper[]) {
  if (kept === "nothing") return broad ? "Applies to everything, and nothing respects it yet" : "Nothing solving it respects it yet";
  const named = keepers.slice(0, NAMED).map((k) => `${k.name} (${k.kind})`);
  const more = keepers.length - named.length;
  const by = `respected by ${named.join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
  const where = elsewhere ? "Applies to everything, and is kept elsewhere" : "Kept";
  return kept === "evidence" ? `${where}, with evidence: ${by}` : `${where} on their word, with no evidence yet: ${by}`;
}

/* A constraint's mark in the rail: a faint tick when its keeping has evidence, a dash when it's only said, a warning when nothing keeps to it, saying which on hover. */
function KeptMark({ kept, said }: { kept: Kept; said: string }) {
  return (
    <Tooltip title={said}>
      <Box
        component="span"
        role="img"
        aria-label={said}
        sx={{ display: "inline-flex", flex: "none", color: kept === "nothing" ? "warning.main" : "text.disabled", "& svg": { fontSize: "15px !important" } }}
      >
        {kept === "nothing" ? <WarningAmberRoundedIcon /> : kept === "evidence" ? <CheckRoundedIcon /> : <RemoveRoundedIcon />}
      </Box>
    </Tooltip>
  );
}
