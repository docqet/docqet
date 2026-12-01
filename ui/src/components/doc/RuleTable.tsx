import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import { Excerpt, InlineMarkdown } from "../markdown/Markdown";
import { Term } from "../term/Term";
import { StandingMark } from "../standing/StandingMark";
import { ConstraintIcon, RULE_STANDING_LABELS, plural } from "../names";
import { tagSx } from "../Fields";
import { type Capability, type Constraint, type Rule, type RuleStanding } from "../../state";
import { docHref } from "../../routes";
import { Empty } from "../shell/layout";
import { cellSubSx, tableCardSx, wideOnly } from "./CapabilityTable";
import { faintSx } from "./DocPage";

/* How a rule stands for a capability, in a few words. */
export const STANDING_SHORT = { gap: "Not held yet", evidence: "Held, with evidence", trust: "Held, on trust" } as const;

export const placesOf = (r: Rule | Constraint) => r.evidence.verifies.length + r.evidence.implements.length;

/* A row: a rule, or a constraint, a rule from outside, with how the capability it's shown for stands on it, if any. */
type Row = { kind: "rule" | "constraint"; doc: Rule | Constraint; followers: number; standing: RuleStanding | null; source: string | null };

/*
 * Rules as a table: each one's name, opening its page, with why it exists
 * under it. With `constraints`, the constraints too, each marked as one,
 * with where it comes from on hover, after the rules. With `capability`,
 * whether that capability holds to each, the ones a gap says it doesn't
 * first; otherwise how many capabilities follow it and how many places are
 * its evidence. Evidence is optional, so none is no warning. On a phone,
 * the evidence is left out: each one's page has it. With `evidenceFirst`, as
 * where the question is whether something is kept, the evidence comes
 * straight after the rule, and shows on a phone too.
 */
export function RuleTable({
  rules,
  constraints = [],
  capability,
  evidenceFirst = false,
}: {
  rules: Rule[];
  constraints?: Constraint[];
  capability?: Capability;
  evidenceFirst?: boolean;
}) {
  if (!rules.length && !constraints.length) return <Empty>None written down yet.</Empty>;
  const rows: Row[] = [
    ...rules.map((r): Row => ({ kind: "rule", doc: r, followers: r.capabilities.length, standing: capability?.ruleStandings[r.id] ?? null, source: null })),
    ...constraints.map((c): Row => ({
      kind: "constraint",
      doc: c,
      followers: c.followers.length,
      standing: capability?.constraintStandings[c.id] ?? null,
      source: c.source,
    })),
  ];
  const sorted = capability ? [...rows].sort((a, b) => Number(b.standing === "gap") - Number(a.standing === "gap")) : rows;
  const evidenceHead = (
    <TableCell align={evidenceFirst ? "left" : "right"} sx={evidenceFirst ? undefined : wideOnly}>
      <Term id="evidence" hoverOnly>
        Evidence
      </Term>
    </TableCell>
  );
  return (
    <TableContainer sx={tableCardSx}>
      <Table sx={{ "& .MuiTableBody-root .MuiTableCell-root": { verticalAlign: "top" } }}>
        <TableHead>
          <TableRow>
            <TableCell>
              <Term id="rule" hoverOnly>
                Rule
              </Term>
            </TableCell>
            {evidenceFirst ? evidenceHead : null}
            {capability ? <TableCell>Standing</TableCell> : <TableCell align="right">Followed by</TableCell>}
            {evidenceFirst ? null : evidenceHead}
          </TableRow>
        </TableHead>
        <TableBody>
          {sorted.map(({ kind, doc: r, followers, standing, source }) => {
            const places = placesOf(r);
            const evidence = (
              <TableCell align={evidenceFirst ? "left" : "right"} sx={evidenceFirst ? undefined : wideOnly}>
                {places ? (
                  plural(places, "place", "places")
                ) : (
                  <Box component="span" sx={faintSx}>
                    None
                  </Box>
                )}
              </TableCell>
            );
            return (
              <TableRow key={`${kind}:${r.id}`}>
                <TableCell sx={{ minWidth: { xs: 160, sm: 280 } }}>
                  <Box component="span" sx={{ display: "flex", gap: 1 }}>
                    {standing ? (
                      <StandingMark standing={standing} label={RULE_STANDING_LABELS[standing]} />
                    ) : kind === "constraint" ? (
                      <Box component="span" sx={{ display: "inline-flex", flex: "none", mt: "2px" }}>
                        <ConstraintIcon size={15} />
                      </Box>
                    ) : (
                      <RuleRoundedIcon sx={{ fontSize: 15, color: "text.secondary", flex: "none", mt: "2px" }} />
                    )}
                    <span>
                      <a href={docHref(kind, r.id)}>{r.name}</a>
                      {kind === "constraint" ? <ConstraintTag source={source} /> : null}
                      <Box component="span" sx={cellSubSx}>
                        <Excerpt text={r.why} lines={2} />
                      </Box>
                    </span>
                  </Box>
                </TableCell>
                {evidenceFirst ? evidence : null}
                {standing ? (
                  <TableCell
                    sx={{
                      whiteSpace: { sm: "nowrap" },
                      color: standing === "gap" ? "warning.main" : "text.secondary",
                      fontWeight: standing === "gap" ? 600 : undefined,
                    }}
                  >
                    {STANDING_SHORT[standing]}
                  </TableCell>
                ) : (
                  <TableCell align="right">
                    {followers || (
                      <Box component="span" sx={faintSx}>
                        None
                      </Box>
                    )}
                  </TableCell>
                )}
                {evidenceFirst ? null : evidence}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

/*
 * A small tag after a constraint's name, among rules, saying it's a
 * constraint, a rule that comes from outside, with where it comes from on
 * hover.
 */
function ConstraintTag({ source }: { source: string | null }) {
  return (
    <Tooltip title={source ? <InlineMarkdown text={`Where it comes from: ${source}`} /> : "A rule that comes from outside"}>
      <Box
        component="span"
        tabIndex={0}
        sx={[tagSx, { display: "inline-block", ml: 1, verticalAlign: "1px", color: "constraint.main", borderColor: "currentColor" }]}
      >
        Constraint
      </Box>
    </Tooltip>
  );
}
