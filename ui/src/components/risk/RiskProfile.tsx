import Box from "@mui/material/Box";
import { CapabilityStability } from "../CapabilityLabel";
import { RiskBars, VERDICT_NAMES } from "./RiskScore";
import { RiskWorkings } from "../popovers/RiskWorkings";
import { STABILITY } from "../stability/stability";
import { docHref } from "../../routes";
import { appliesAt, riskScore, verdictOf, type Affected, type Risk, type Verdict } from "../../state";

/* Risk's verdict as a color: unacceptable the alarm color, tolerable the soft yellow, and acceptable neutral, since it may rightly stay open for good. */
export const VERDICT_COLOR: Record<Verdict, string> = { unacceptable: "error.main", tolerable: "impact.inconvenient", acceptable: "text.disabled" };

/* Whether something breaks a claim, and why, in a sentence. */
export type Claim = { breaks: boolean; text: string };

/* The box a risk profile, or what stands in for one, sits in. */
export const profileBoxSx = {
  px: 2.5,
  py: 2.25,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
} as const;

/*
 * The risk profile of a gap or a rated decision, a section of its own on its
 * page: its risk and verdict, and what that means; how it's worked out on
 * the capability it scores highest on, each part as its tag, opening what it
 * means, with where it sits in its range and what it contributes; which
 * claims it breaks, and why, or why it breaks none; and, on more than one
 * capability, its score on each, highest first.
 */
export function RiskProfile({ risk, claims }: { risk: Risk; claims: Claim[] }) {
  const top = risk.on[0];
  return (
    <Box component="section" sx={{ maxWidth: 820, mb: 3 }}>
      <Box component="h2" sx={{ mb: 1.25, fontSize: 15, fontWeight: 700 }}>
        Risk
      </Box>
      <Box
        sx={{
          ...profileBoxSx,
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) minmax(0, 1.4fr)" },
          gap: "16px 28px",
        }}
      >
        {/* Its risk, large, in its verdict's color, and what the verdict means. */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
          <Box
            component="span"
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 1,
              fontSize: 28,
              fontWeight: 750,
              lineHeight: 1.1,
              whiteSpace: "nowrap",
              fontVariantNumeric: "tabular-nums",
              color: VERDICT_COLOR[risk.verdict],
            }}
          >
            <RiskBars verdict={risk.verdict} size="small" />
            {riskScore(risk.score)}
            <Box component="span" sx={{ fontSize: 15, fontWeight: 700 }}>
              {VERDICT_NAMES[risk.verdict].name}
            </Box>
          </Box>
          <Box component="span" sx={{ fontSize: 13.5, color: "text.secondary" }}>
            {VERDICT_NAMES[risk.verdict].means}
          </Box>
        </Box>
        {top ? (
          <Box sx={{ gridRow: { sm: "span 2" }, minWidth: 0 }}>
            <RiskWorkings risk={risk} on={top} interactive />
          </Box>
        ) : (
          <Box component="p" sx={{ color: "text.disabled" }}>
            It isn&rsquo;t on any capability showing.
          </Box>
        )}
        <Box sx={{ display: "grid", gap: 0.5 }}>
          {claims.map((c, i) => (
            <Box component="p" key={i} sx={{ fontSize: 13.5, lineHeight: 1.5, color: c.breaks ? "warning.main" : "text.secondary" }}>
              {c.text}
            </Box>
          ))}
        </Box>
      </Box>
      {/* Its score on each capability it's on, highest first. */}
      {risk.on.length > 1 ? (
        <Box sx={{ mt: 2 }}>
          <Box component="h3" sx={{ mb: 0.75, typography: "overline", color: "text.disabled" }}>
            On each of its {risk.on.length} capabilities
          </Box>
          <Box
            component="ul"
            sx={{
              bgcolor: "background.paper",
              border: 1,
              borderColor: "divider",
              borderRadius: "10px",
              "& > li + li": { borderTop: 1, borderColor: "divider" },
            }}
          >
            {risk.on.map((o) => (
              <Box
                component="li"
                key={o.capability.id}
                sx={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr) auto auto 3em",
                  alignItems: "center",
                  gap: 1.5,
                  px: 1.75,
                  py: 0.875,
                  fontSize: 13.5,
                }}
              >
                <Box
                  component="a"
                  href={docHref("capability", o.capability.id)}
                  sx={{ color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }}
                >
                  {o.capability.name}
                </Box>
                {o.claim ? (
                  <Box component="span" sx={{ fontSize: 12, fontWeight: 600, color: "warning.main" }}>
                    Breaks a claim
                  </Box>
                ) : (
                  /* Holding its column, so its stability lines up with the others'. */
                  <span />
                )}
                <CapabilityStability level={o.capability.stability} name={o.capability.name} />
                <Box
                  component="span"
                  sx={{ minWidth: "2.5em", textAlign: "right", fontWeight: 600, fontVariantNumeric: "tabular-nums", color: VERDICT_COLOR[verdictOf(o.score)] }}
                >
                  {riskScore(o.score)}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}

/*
 * For each rule and expected outcome a gap affects, whether it breaks a
 * claim, and why: a rule, where a capability it's on with a level follows
 * it; an outcome, where a capability it's on is at a level that expects it.
 * Affecting neither, it breaks none.
 */
export function gapClaims(affected: Affected[], risk: Risk): Claim[] {
  const started = risk.on.filter((o) => o.weight > 0).map((o) => o.capability);
  const claims = affected.flatMap((a): Claim[] => {
    if (a.kind === "rule") {
      const by = started.filter((c) => c.rules.includes(a.rule.id));
      return [
        by.length
          ? { breaks: true, text: `It breaks a claim: ${names(by)} ${by.length === 1 ? "follows" : "follow"} “${a.rule.name}”, and it doesn't hold to it yet.` }
          : { breaks: false, text: `It doesn't hold to “${a.rule.name}”, but no capability it's on with a level follows it, so it breaks no claim there.` },
      ];
    }
    if (a.kind === "outcome") {
      const level = STABILITY[a.outcome.level].name;
      const by = started.filter((c) => appliesAt(a.outcome, c.stability));
      return [
        by.length
          ? {
              breaks: true,
              text: `It breaks a claim: ${level} expects “${a.outcome.text}”, and ${names(by)} ${by.length === 1 ? "is" : "are"} at a level that does.`,
            }
          : {
              breaks: false,
              text: `It falls short of “${a.outcome.text}”, which ${level} expects, but no capability it's on is at a level that does, so it breaks no claim there.`,
            },
      ];
    }
    return [];
  });
  return claims.length ? claims : [{ breaks: false, text: "It affects no rule or expected outcome, so it breaks no claim." }];
}

/*
 * For each expected outcome a rated decision leaves open, whether it breaks
 * a claim, and why: where a capability it's on is at a level that expects
 * the outcome, whether it's met isn't settled, so nobody can vouch for what
 * people rely on. Leaving none open, it breaks none.
 */
export function decisionClaims(affected: Affected[], risk: Risk): Claim[] {
  const started = risk.on.filter((o) => o.weight > 0).map((o) => o.capability);
  const claims = affected.flatMap((a): Claim[] => {
    if (a.kind !== "outcome") return [];
    const level = STABILITY[a.outcome.level].name;
    const by = started.filter((c) => appliesAt(a.outcome, c.stability));
    return [
      by.length
        ? {
            breaks: true,
            text: `It breaks a claim: ${level} expects “${a.outcome.text}”, and ${names(by)} ${by.length === 1 ? "is" : "are"} at a level that does, so whether it's met isn't settled.`,
          }
        : {
            breaks: false,
            text: `It leaves “${a.outcome.text}” open, which ${level} expects, but no capability it's on is at a level that does, so it breaks no claim there.`,
          },
    ];
  });
  return claims.length ? claims : [{ breaks: false, text: "It leaves no expected outcome open, so it breaks no claim." }];
}

/* Capabilities by name: "A", "A and B", or, past three, how many. */
const names = (capabilities: { name: string }[]) =>
  capabilities.length > 3
    ? `${capabilities.length} capabilities it's on`
    : capabilities.length > 1
      ? `${capabilities
          .slice(0, -1)
          .map((c) => c.name)
          .join(", ")} and ${capabilities[capabilities.length - 1].name}`
      : capabilities[0].name;
