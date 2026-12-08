import Box from "@mui/material/Box";
import { Fragment, type ReactNode } from "react";
import { CapabilityStability } from "../CapabilityLabel";
import { StabilityMark } from "../stability/StabilityMark";
import { ClaimTag, tagFocusSx } from "../risk/ImpactBadge";
import { docHref } from "../../routes";
import { outcomeDocId, type RiskOn } from "../../state";
import type { Claim } from "../risk/RiskProfile";
import { DetailsCard, DetailsEyebrow, DetailsPopover } from "./DetailsPopover";

/*
 * Whether it breaks a claim on `on`, for RiskWorkings' `claim` where there's
 * room to open what: "Keeps them", or "Breaks one", opening the claims it
 * breaks there. It's given to RiskWorkings rather than
 * built in it, since popovers that never open it import RiskWorkings early.
 */
export function ClaimsValue({ on, claims }: { on: RiskOn; claims: Claim[] }) {
  if (!on.claim) return <ClaimTag breaks={false}>Keeps them</ClaimTag>;
  const here = claims.filter((c) => c.by.some((b) => b.id === on.capability.id));
  const label = here.length > 1 ? `Breaks ${here.length}` : "Breaks one";
  return here.length ? <ClaimPopover claims={here}>{label}</ClaimPopover> : <ClaimTag breaks>{label}</ClaimTag>;
}

/* A broken claim's tag, saying `children`, that opens what those claims are on hover, focus or tap. */
export function ClaimPopover({ claims, children }: { claims: Claim[]; children: ReactNode }) {
  return (
    <DetailsPopover title={<ClaimDetails claims={claims} />}>
      <Box component="span" tabIndex={0} sx={tagFocusSx}>
        <ClaimTag breaks>{children}</ClaimTag>
      </Box>
    </DetailsPopover>
  );
}

/*
 * The claims it breaks, each as what's promised, then what makes it a
 * claim: for an outcome, the quality and the level that expects it; for a
 * rule, that it's a rule; and the capabilities that don't meet it, or where
 * a decision leaves it unsettled, each with its level.
 */
function ClaimDetails({ claims }: { claims: Claim[] }) {
  return (
    <DetailsCard card width={360}>
      <DetailsEyebrow>{claims.length > 1 ? `The ${claims.length} claims it breaks` : "The claim it breaks"}</DetailsEyebrow>
      {claims.map((c, i) => (
        <Box key={i} sx={[{ mt: 0.75 }, i > 0 && { mt: 1.25, pt: 1.25, borderTop: 1, borderColor: "divider" }]}>
          <Box
            component="a"
            href={c.outcome ? docHref("outcome", outcomeDocId(c.outcome.outcome.id)) : c.rule ? docHref("rule", c.rule.id) : undefined}
            sx={[linkSx, { fontWeight: 700 }]}
          >
            {c.outcome ? c.outcome.outcome.text : c.rule?.name}
          </Box>
          <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "84px minmax(0, 1fr)", alignItems: "baseline", gap: "4px 8px", mt: 0.75 }}>
            {c.outcome ? (
              <>
                <Row label="Quality">
                  <Box component="a" href={docHref("quality", c.outcome.quality.id)} sx={linkSx}>
                    {c.outcome.quality.name}
                  </Box>
                </Row>
                <Row label="Expected at">
                  <StabilityMark level={c.outcome.outcome.level} statement={false} focusable={false} />
                </Row>
              </>
            ) : c.rule ? (
              <Row label="Kind">A rule they follow</Row>
            ) : null}
            <Row label={c.standing === "open" ? "Unsettled on" : c.rule ? "Not held by" : "Not met by"}>
              <Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: "2px 12px" }}>
                {c.by.map((cap) => (
                  <Box component="span" key={cap.id} sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
                    <Box component="a" href={docHref("capability", cap.id)} sx={linkSx}>
                      {cap.name}
                    </Box>
                    <CapabilityStability level={cap.stability} name={cap.name} focusable={false} />
                  </Box>
                ))}
              </Box>
            </Row>
          </Box>
        </Box>
      ))}
    </DetailsCard>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Fragment>
      <Box component="dt" sx={{ color: "text.secondary" }}>
        {label}
      </Box>
      <Box component="dd">{children}</Box>
    </Fragment>
  );
}

const linkSx = { color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } } as const;
