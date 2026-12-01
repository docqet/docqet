import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import { Excerpt } from "../markdown/Markdown";
import { Term } from "../term/Term";
import { StandingMark } from "../standing/StandingMark";
import { RULE_STANDING_LABELS, plural } from "../names";
import { type Capability, type Rule } from "../../state";
import { docHref } from "../../routes";
import { Empty } from "../shell/layout";
import { cellSubSx, tableCardSx, wideOnly } from "./CapabilityTable";
import { faintSx } from "./DocPage";

/* How a rule stands for a capability, in a few words. */
export const STANDING_SHORT = { gap: "Not held yet", evidence: "Held, with evidence", trust: "Held, on trust" } as const;

export const placesOf = (r: Rule) => r.evidence.verifies.length + r.evidence.implements.length;

/*
 * Rules as a table: each one's name, opening its page, with why it exists
 * under it. With `capability`, whether that capability holds to it, the ones
 * a gap says it doesn't first; otherwise how many capabilities follow it and
 * how many places are its evidence. Evidence is optional, so none is no
 * warning. On a phone, the evidence is left out: each rule's page has it.
 * With `evidenceFirst`, as where the question is whether something is kept,
 * the evidence comes straight after the rule, and shows on a phone too.
 */
export function RuleTable({ rules, capability, evidenceFirst = false }: { rules: Rule[]; capability?: Capability; evidenceFirst?: boolean }) {
  if (!rules.length) return <Empty>None written down yet.</Empty>;
  const sorted = capability
    ? [...rules].sort((a, b) => Number(capability.ruleStandings[b.id] === "gap") - Number(capability.ruleStandings[a.id] === "gap"))
    : rules;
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
          {sorted.map((r) => {
            const standing = capability ? capability.ruleStandings[r.id] : null;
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
              <TableRow key={r.id}>
                <TableCell sx={{ minWidth: { xs: 160, sm: 280 } }}>
                  <Box component="span" sx={{ display: "flex", gap: 1 }}>
                    {standing ? (
                      <StandingMark standing={standing} label={RULE_STANDING_LABELS[standing]} />
                    ) : (
                      <RuleRoundedIcon sx={{ fontSize: 15, color: "text.secondary", flex: "none", mt: "2px" }} />
                    )}
                    <span>
                      <a href={docHref("rule", r.id)}>{r.name}</a>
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
                    {r.capabilities.length || (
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
