// docqet:implements capability:open-decisions component:decisions-page
import Box from "@mui/material/Box";
import { LEFT_KINDS, LeftLabel } from "../../components/left/LeftMark";
import { LeftHeader, LeftLink, LeftLinks, OutcomeLink, plainTitle } from "../../components/left/LeftPage";
import { InlineMarkdown, plainText } from "../../components/markdown/Markdown";
import { RiskProfile, decisionClaims, profileBoxSx } from "../../components/risk/RiskProfile";
import { capabilitiesOfSubject } from "../../components/structure";
import { tradeoffHref } from "../../components/Fields";
import { View } from "../../components/shell/layout";
import { Missing } from "../../components/doc/Missing";
import { docHref, type Route } from "../../routes";
import { affectedBy, findDecision, type DocqetState, type HeldDecision } from "../../state";

/*
 * One open decision's page, at `?decision=<kind>:<id>#<n>`: decisions have
 * no IDs, so it's the doc it's on and where it is among that doc's, as the
 * server tells them apart. Its topic comes first, as the heading, with what
 * it's on above it and its question in full under it; with no topic, the
 * question is the heading. Then its risk, when it's rated, or why it has
 * none. Then only the links it has: the gaps waiting on its answer, the
 * tradeoffs it reopens and the expected outcomes it leaves open.
 */
export default function DecisionPage({ state, id }: { state: DocqetState; id: string; route: Route }) {
  const held = findDecision(state, id);
  if (!held) return <Missing kind="open decision" id={id} />;
  return <DecisionView state={state} held={held} />;
}

function DecisionView({ state, held }: { state: DocqetState; held: HeldDecision }) {
  const { decision: d, on } = held;
  const rated = d.risk && d.impact && d.likelihood && d.reach ? d.risk : null;
  const affected = affectedBy(state, d);
  const waiting = affected.flatMap((a) => (a.kind === "gap" ? [a.gap] : []));
  const reopened = affected.flatMap((a) => (a.kind === "tradeoff" ? [a.tradeoff] : []));
  const capabilities = rated?.on.length ? rated.on.map((o) => o.capability) : capabilitiesOfSubject(state, on.kind, on.doc.id);

  return (
    <View title={plainTitle(d.topic ?? plainText(d.question))}>
      <LeftHeader
        state={state}
        label={<LeftLabel kind="decision">{LEFT_KINDS.decision.one}</LeftLabel>}
        subject={{ type: on.kind, id: on.doc.id }}
        capabilities={capabilities}
        title={d.topic ?? <InlineMarkdown text={d.question} />}
        text={d.topic ? d.question : null}
      />

      {rated ? (
        <RiskProfile risk={rated} claims={decisionClaims(affected, rated)} />
      ) : (
        <Box component="section" sx={{ maxWidth: 820, mb: 3 }}>
          <Box component="h2" sx={{ mb: 1.25, fontSize: 15, fontWeight: 700 }}>
            Risk
          </Box>
          <Box sx={{ ...profileBoxSx, display: "grid", gap: 0.5, fontSize: 13.5, lineHeight: 1.5, color: "text.secondary" }}>
            <Box component="p" sx={{ fontSize: 15, fontWeight: 700, color: "text.primary" }}>
              Not rated
            </Box>
            <p>
              Its answer changes nothing anyone relies on, so it carries no risk, and answering it isn&rsquo;t one of the steps that would make anything more
              ready.
            </p>
          </Box>
        </Box>
      )}

      {affected.length ? (
        <LeftLinks>
          {waiting.length ? (
            <LeftLink label="Holds up">
              <Box component="ul" sx={{ display: "grid", gap: 0.75, minWidth: 0 }}>
                {waiting.map((g) => (
                  <li key={g.id}>
                    <a href={docHref("gap", g.id)}>
                      <InlineMarkdown text={g.name} />
                    </a>
                  </li>
                ))}
              </Box>
            </LeftLink>
          ) : null}
          {reopened.length ? (
            <LeftLink label="Reopens">
              <Box component="ul" sx={{ display: "grid", gap: 0.75, minWidth: 0 }}>
                {reopened.map((t) => (
                  <li key={t.id}>
                    <a href={tradeoffHref(t)}>
                      <InlineMarkdown text={t.name} />
                    </a>
                  </li>
                ))}
              </Box>
            </LeftLink>
          ) : null}
          {affected.map((a) => (a.kind === "outcome" ? <OutcomeLink key={a.outcome.id} label="Leaves open" outcome={a.outcome} quality={a.quality} /> : null))}
        </LeftLinks>
      ) : null}
    </View>
  );
}
