// docqet:implements capability:choices component:tradeoffs-page
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { LeftLabel } from "../../components/left/LeftMark";
import { InTheCode, LeftHeader, LeftLink, LeftLinks, OutcomeLink, plainTitle } from "../../components/left/LeftPage";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { capabilitiesOfSubject } from "../../components/structure";
import { tradeoffKind } from "../../components/TradeoffRows";
import { HeldDecisions } from "../../components/Fields";
import { View } from "../../components/shell/layout";
import { Missing } from "../../components/doc/Missing";
import type { Route } from "../../routes";
import { subjectOf, type DocqetState, type Tradeoff } from "../../state";

/*
 * One tradeoff's page. What was chosen comes first, as the heading, with
 * what it's on above it, marked reopened when an open decision has put it in
 * question, and what was chosen and what wasn't under it. Then the choice
 * itself: its drawback beside its benefit, or that no benefit is written
 * down, since without one there's nothing to weigh the drawback against. It
 * has no risk, since it's chosen. Then only the links it has: the expected
 * outcomes it falls short of on purpose, the open decisions that reopen it,
 * and where the code marks it.
 */
export default function TradeoffPage({ state, id }: { state: DocqetState; id: string; route: Route }) {
  const tradeoff = state.tradeoffs.find((t) => t.id === id);
  if (!tradeoff) return <Missing kind="tradeoff" id={id} />;
  return <TradeoffView state={state} tradeoff={tradeoff} />;
}

function TradeoffView({ state, tradeoff: t }: { state: DocqetState; tradeoff: Tradeoff }) {
  const subject = subjectOf(t);
  const reopened = t.decisions;
  return (
    <View title={plainTitle(t.name)}>
      <LeftHeader
        state={state}
        label={<LeftLabel kind="tradeoff">{tradeoffKind(t)}</LeftLabel>}
        subject={subject}
        capabilities={capabilitiesOfSubject(state, subject.type, subject.id)}
        title={t.name}
        text={t.description}
        aside={
          reopened.length ? (
            <Box component="span" sx={{ fontSize: 12, fontWeight: 600, color: "primary.main" }}>
              Reopened
            </Box>
          ) : null
        }
      />

      <Box component="section" sx={{ maxWidth: 820, mb: 3 }}>
        <Box component="h2" sx={{ mb: 1.25, fontSize: 15, fontWeight: 700 }}>
          The choice
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.5 }}>
          <Side label="Drawback" color="warning.main">
            <InlineMarkdown text={t.drawback} />
          </Side>
          <Side label="Benefit" color="success.main">
            {t.benefit?.trim() ? (
              <InlineMarkdown text={t.benefit} />
            ) : (
              <Box component="span" sx={{ color: "text.disabled" }}>
                No benefit written down, so there&rsquo;s nothing to weigh the drawback against.
              </Box>
            )}
          </Side>
        </Box>
      </Box>

      <LeftLinks>
        {t.affected.map((a) =>
          a.kind === "outcome" ? <OutcomeLink key={a.outcome.id} label="Falls short of" outcome={a.outcome} quality={a.quality} /> : null,
        )}
        {reopened.length ? (
          <LeftLink label="Reopened by">
            <HeldDecisions held={reopened} />
          </LeftLink>
        ) : null}
        <InTheCode state={state} places={t.places} />
      </LeftLinks>
    </View>
  );
}

/* One side of the choice, in a card: its label in its color, then what it says. */
function Side({ label, color, children }: { label: string; color: string; children: ReactNode }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 0.75,
        px: 2.25,
        py: 1.75,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderTop: 3,
        borderTopColor: color,
        borderRadius: "10px",
      }}
    >
      <Box component="h3" sx={{ fontSize: 11, fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color }}>
        {label}
      </Box>
      <Box sx={{ fontSize: 14.5, lineHeight: 1.55 }}>{children}</Box>
    </Box>
  );
}
