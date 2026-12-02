// docqet:implements capability:view-problems
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { ConstraintIcon } from "../../../components/names";
import { type RelatedItem } from "../../../components/doc/Related";
import { docHref } from "../../../routes";
import { find, technicalDoc, type Constraint, type DocqetState, type Evidence, type Problem } from "../../../state";

/*
 * The constraints a problem is subject to, as the rail lists them, each with
 * a mark saying how what solves it keeps to it. A tick only when something
 * keeping to it has evidence: a capability that follows it holding to it
 * with evidence, or a rule, mechanism or component respecting it with code
 * annotated as implementing or verifying it. A dash when something says it
 * keeps to it, but nothing shows it yet; a warning when nothing solving it
 * keeps to it, since the solution may break it without anyone having said
 * otherwise. The mark's tooltip says which, naming what keeps to it.
 */
export const relatedSubjectTo = (state: DocqetState, problem: Problem): RelatedItem[] =>
  problem.constraints.map(({ constraint, keptBy, unaddressed }) => {
    const found = find(state.constraints, constraint);
    const keepers = keptBy.flatMap((ref) => keeperOf(state, ref, found) ?? []);
    const kept: Kept = unaddressed ? "nothing" : keepers.some((k) => k.evidenced) ? "evidence" : "said";
    return {
      key: constraint,
      href: docHref("constraint", constraint),
      icon: <ConstraintIcon size={15} />,
      name: found?.name ?? constraint,
      after: <KeptMark kept={kept} said={keptText(kept, keepers)} />,
    };
  });

/* How a constraint is kept: with evidence, only by what says so, or not at all. */
type Kept = "evidence" | "said" | "nothing";

/* Something that keeps to a constraint: its name, what kind of doc it is, and whether it has evidence of it. */
type Keeper = { name: string; kind: string; evidenced: boolean };

const places = (evidence: Evidence) => evidence.implements.length + evidence.verifies.length;

/*
 * What a reference that keeps to a constraint names, or null when it isn't
 * showing. A capability that follows it has evidence when it holds to it
 * with evidence, as its standing says; a rule, mechanism or component that
 * respects it, when anything implements or verifies it.
 */
function keeperOf(state: DocqetState, ref: string, constraint: Constraint | undefined): Keeper | null {
  const kind = ref.slice(0, ref.indexOf(":"));
  const id = ref.slice(ref.indexOf(":") + 1);
  if (kind === "capability") {
    const capability = find(state.capabilities, id);
    return capability ? { name: capability.name, kind, evidenced: constraint?.standings[id] === "evidence" } : null;
  }
  const doc = kind === "rule" ? find(state.rules, id) : technicalDoc(state, ref);
  return doc ? { name: doc.name, kind, evidenced: places(doc.evidence) > 0 } : null;
}

/* At most this many keepers are named in a mark's tooltip. */
const NAMED = 3;

/* Whether what solves a problem keeps to one of its constraints, in a few words, naming what keeps to it. */
function keptText(kept: Kept, keepers: Keeper[]) {
  if (kept === "nothing") return "Nothing solving it keeps to it yet";
  const named = keepers.slice(0, NAMED).map((k) => `${k.name} (${k.kind})`);
  const more = keepers.length - named.length;
  const by = `kept by ${named.join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
  return kept === "evidence" ? `Kept, with evidence: ${by}` : `Kept on their word, with no evidence yet: ${by}`;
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
