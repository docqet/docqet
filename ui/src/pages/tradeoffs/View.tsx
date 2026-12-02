// docqet:implements capability:view-tradeoffs component:tradeoffs-page
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { tradeoffKind } from "../../components/TradeoffRows";
import { initiativesOf } from "../../components/Initiatives";
import { capabilitiesOn } from "../../components/structure";
import { Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocView, docGo } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import { DocBody, RelatedGroup, relatedConstraints, relatedInitiatives } from "../../components/doc/Related";
import { Missing } from "../../components/doc/Missing";
import type { Route } from "../../routes";
import type { DocqetState, Tradeoff } from "../../state";
import { CODE_TAB, InTheCode, LeftHeader, OutcomeGroup, constraintsOn, plainTitle, relatedDecisions, relatedOn } from "../../components/left/LeftDoc";
import { Trail } from "../../components/doc/Trail";
import { hereOf } from "../../components/doc/DocMap";

/* A tradeoff's page, or what shows when it isn't in the projects showing. */
export default function TradeoffPage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const tradeoff = state.tradeoffs.find((t) => t.id === id);
  if (!tradeoff) return <Missing kind="tradeoff" id={id} />;
  return <TradeoffView state={state} tradeoff={tradeoff} route={route} />;
}

/*
 * A tradeoff, laid out as every doc page is. First where it sits, under its
 * side's Tradeoffs, its kind, product or technical, and its name. Every
 * tradeoff is chosen, so there's no figure to show, unless open decisions
 * have reopened it, and then one says how many. Then its benefit beside its
 * drawback, and under them its tabs: what was chosen, its body, and where
 * the code marks it. Beside them, always in sight, what it's related to: the docs
 * it's on, the constraints they keep to, the expected outcomes it falls
 * short of on purpose, the initiatives of the capabilities it covers, and
 * the open decisions that reopen it.
 */
function TradeoffView({ state, tradeoff: t, route }: { state: DocqetState; tradeoff: Tradeoff; route: Route }) {
  const go = docGo(state);
  const reopened = t.decisions;
  const capabilities = capabilitiesOn(state, t.on);

  const tabs: TabDef[] = [ABOUT_TAB, { ...CODE_TAB, count: t.places.length || undefined }];
  const tab = currentTab(route, tabs);

  return (
    <DocView title={plainTitle(t.name)} route={route}>
      <DocBody
        header={
          <LeftHeader
            trail={<Trail state={state} route={route} />}
            kind="tradeoff"
            term="tradeoff"
            name="Tradeoff"
            note={tradeoffKind(t)}
            title={t.name}
            lede={t.description}
          />
        }
        figures={
          reopened.length ? (
            <Stat
              label="Reopened"
              term="open-decision"
              value={
                <Box component="span" sx={{ color: "primary.main" }}>
                  By {reopened.length} open {reopened.length === 1 ? "decision" : "decisions"}
                </Box>
              }
              note={`Until ${reopened.length === 1 ? "it's" : "they're"} answered, the choice is in question`}
            />
          ) : undefined
        }
        here={hereOf("tradeoff", plainTitle(t.name))}
        related={
          <>
            <RelatedGroup label="On" items={relatedOn(state, t.on)} />
            <RelatedGroup label="Keeps to" term="constraint" items={relatedConstraints(constraintsOn(state, t.on))} />
            <OutcomeGroup label="Falls short of" affected={t.affected} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
            <RelatedGroup label="Reopened by" term="open-decision" items={relatedDecisions(reopened)} />
          </>
        }
      >
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.5, mb: 3 }}>
          <Side label="Benefit" color="success.main">
            {t.benefit?.trim() ? (
              <InlineMarkdown text={t.benefit} />
            ) : (
              <Box component="span" sx={{ color: "text.disabled" }}>
                No benefit written down, so there&rsquo;s nothing to weigh the drawback against.
              </Box>
            )}
          </Side>
          <Side label="Drawback" color="warning.main">
            <InlineMarkdown text={t.drawback} />
          </Side>
        </Box>
        <Tabs tabs={tabs} current={tab} />
        {tab === ABOUT_TAB.id ? <About {...go} kind="tradeoff" doc={t} /> : null}
        {tab === CODE_TAB.id ? <InTheCode state={state} places={t.places} /> : null}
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
