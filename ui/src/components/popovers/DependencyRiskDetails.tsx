import Box from "@mui/material/Box";
import { DEPENDENCY_RISK, verdictOf, type UnstableDependency } from "../../state";
import { VERDICT_COLORS, VERDICT_NAMES } from "../risk/RiskScore";
import { DetailsCard, DetailsEyebrow } from "./DetailsPopover";
import { RiskWorkings } from "./RiskWorkings";

/* An unstable dependency's risk on the capability that depends: what it depends on, its verdict, its score, and how it's worked out. */
export function DependencyRiskDetails({ dependency }: { dependency: UnstableDependency }) {
  const on = dependency.risk;
  const verdict = verdictOf(on.score);
  return (
    <DetailsCard card width={340}>
      <DetailsEyebrow>How its risk is worked out</DetailsEyebrow>
      <Box sx={{ mt: 1, color: "text.secondary" }}>
        {on.capability.name} depends on {dependency.capability.name}, which is less stable than it.
      </Box>
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1, mt: 1, mb: 1.5, fontSize: "1.05em", fontWeight: 700 }}>
        <Box component="span" sx={{ color: VERDICT_COLORS[verdict] }}>
          {VERDICT_NAMES[verdict].name}
        </Box>
        <Box component="span" sx={{ fontWeight: 500, color: "text.secondary" }}>
          {on.score} of 100
        </Box>
      </Box>
      <RiskWorkings risk={{ ...DEPENDENCY_RISK, likelihood: dependency.likelihood }} on={on} dependsOn={dependency.capability} />
    </DetailsCard>
  );
}
