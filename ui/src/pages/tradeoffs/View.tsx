// docqet:implements capability:choices component:tradeoffs-page
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { LeftLabel } from "../../components/left/LeftMark";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { capabilitiesOfSubject } from "../../components/structure";
import { tradeoffKind } from "../../components/TradeoffRows";
import { initiativesOf } from "../../components/Initiatives";
import { PageHeader, Section, Stat } from "../../components/shell/layout";
import { DocView } from "../../components/doc/DocPage";
import { DocBody, RelatedGroup, relatedInitiatives } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import type { Route } from "../../routes";
import { subjectOf, type DocqetState, type Tradeoff } from "../../state";
import { InTheCode, LeftTrail, OutcomeGroup, plainTitle, relatedDecisions } from "../../components/left/LeftDoc";

/* A tradeoff's page, or what shows when it isn't in the projects showing. */
export default function TradeoffPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const tradeoff = state.tradeoffs.find((t) => t.id === id);
  if (!tradeoff) return <Missing kind="tradeoff" id={id} />;
  return <TradeoffView state={state} tradeoff={tradeoff} route={route} />;
}

/*
 * A tradeoff, laid out as every doc page is. First the thing itself: where
 * it sits, from Tradeoffs down to what it's on, its kind, what was chosen in
 * a few words and in full, and its figure, where it stands: chosen, so it
 * carries no risk, or reopened, when an open decision has put it in
 * question. Then, beside what it says, always in sight, what it's related
 * to: the expected outcomes it falls short of on purpose, the open decisions
 * that reopen it, and the initiatives of the capabilities it covers. What it
 * says is the choice itself, its drawback beside its benefit, and where the
 * code marks it.
 */
function TradeoffView({ state, tradeoff: t, route }: { state: DocqetState; tradeoff: Tradeoff; route: Route }) {
  const subject = subjectOf(t);
  const reopened = t.decisions;
  const capabilities = capabilitiesOfSubject(state, subject.type, subject.id);
  return (
    <DocView title={plainTitle(t.name)} route={route}>
      <PageHeader
        trail={<LeftTrail state={state} section="tradeoffs" label="Tradeoffs" subject={subject} />}
        kind={<LeftLabel kind="tradeoff">{tradeoffKind(t)}</LeftLabel>}
        title={t.name}
        lede={t.description ? <InlineMarkdown text={t.description} /> : undefined}
        stats={
          <Stat
            label="Standing"
            term="tradeoff"
            value={
              reopened.length ? (
                <Box component="span" sx={{ color: "primary.main" }}>
                  Reopened
                </Box>
              ) : (
                "Chosen"
              )
            }
            note={
              reopened.length
                ? `${reopened.length === 1 ? "An open decision puts" : `${reopened.length} open decisions put`} it in question`
                : "It carries no risk, since it's chosen"
            }
          />
        }
      />
      <DocBody
        related={
          <>
            <OutcomeGroup label="Falls short of" affected={t.affected} empty="Nothing named" />
            <RelatedGroup label="Reopened by" term="open-decision" items={relatedDecisions(reopened)} empty="No open decision" />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Section title="The choice">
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
        </Section>
        <InTheCode state={state} places={t.places} />
      </DocBody>
    </DocView>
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
