// docqet:implements capability:view-rules
import Box from "@mui/material/Box";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import { plural } from "../../components/names";
import { Excerpt, InlineMarkdown } from "../../components/markdown/Markdown";
import { SIDE_NAMES, type Route } from "../../routes";
import { KindMark, PageHeader, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { capabilitiesById, duplicatesOf, find, followersOfRule, gapsById, type DocqetState, type Reference, type Rule } from "../../state";
import { DocView, WarningCallout, docGo, docTrail, tabHref, type DocGo } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import {
  DocBody,
  RelatedGroup,
  relatedConcepts,
  areasOfFeatures,
  featuresOfCapabilities,
  relatedAreas,
  relatedFeatures,
  relatedInitiatives,
} from "../../components/doc/Related";
import { FeatureFollowers, Followers, RuleEvidence, TechnicalFollowers } from "../../components/doc/Followers";
import { keptBy, placesOf, standingCounts } from "../../components/doc/RuleList";
import { KeptByStat, KnownRiskFigure } from "../../components/doc/Kept";
import { GAPS_TAB, GapsTab } from "../../components/doc/Open";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";
import { Trail } from "../../components/doc/Trail";
import { FEEDBACK_TAB, useFeedbackTab } from "../../components/feedback/FeedbackTab";
import { UPDATES_TAB, useUpdatesTab } from "../../components/updates/UpdatesTab";

/* A rule's page, or what shows when it isn't in the projects showing. */
export default function RulePage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const rule = find(state.rules, id);
  if (!rule) return <Missing kind="rule" id={id} />;
  return <RuleView rule={rule} route={route} {...docGo(state)} />;
}

/*
 * A rule, laid out as every doc page is: what must always hold, and does
 * it? First where it sits, under its side's Rules, its name and sentence,
 * and, for one from outside, where it comes from; then how many things
 * keep to it, with how many with evidence, and how many known gaps say it
 * isn't held yet. Then, beside its tabs, what it's related to: the concepts
 * it's in the words of, and, for a product rule, the features and areas of
 * the capabilities that follow it, and their initiatives. Its first tab is
 * what it is, its fields and body; the rest are what follows it, the
 * capabilities for a product rule, with the features whose area follows it for them all, or the mechanisms and the components for
 * a technical one, the evidence that it holds, and its known gaps, when it
 * has any.
 */
function RuleView({ rule, route, ...go }: DocGo & { rule: Rule; route: Route }) {
  const { state } = go;
  const technical = rule.kind === "technical";
  const capabilities = capabilitiesById(state, rule.capabilities);
  const mechanisms = rule.mechanisms.flatMap((id) => find(state.mechanisms, id) ?? []);
  const components = rule.components.flatMap((id) => find(state.components, id) ?? []);
  const through = rule.features.flatMap((id) => find(state.features, id) ?? []);
  const features = [...new Set([...through, ...featuresOfCapabilities(state, capabilities)])];
  const gaps = gapsById(state, rule.gaps);
  const counts = standingCounts(state, rule);
  const concepts = rule.concepts.flatMap((cid) => find(state.concepts, cid) ?? []);

  /* What follows it, in words, and the tab that lists the first of them. */
  const followers = technical
    ? [
        { tab: "mechanisms", n: mechanisms.length, words: plural(mechanisms.length, "mechanism", "mechanisms") },
        { tab: "components", n: components.length, words: plural(components.length, "component", "components") },
      ].filter((f) => f.n)
    : [
        { tab: "features", n: through.length, words: plural(through.length, "feature", "features") },
        { tab: "capabilities", n: capabilities.length, words: plural(capabilities.length, "capability", "capabilities") },
      ].filter((f) => f.n || (f.tab === "capabilities" && !through.length));
  const notHeld =
    technical || through.length ? `${counts.gap} of ${followersOfRule(rule).length} that follow it` : plural(counts.gap, "capability", "capabilities");

  const feedback = useFeedbackTab(state, { kind: "rule", id: rule.id });
  const updates = useUpdatesTab(state, { kind: "rule", id: rule.id });
  const tabs: TabDef[] = [
    ABOUT_TAB,
    ...(technical
      ? [
          /* One nothing follows keeps a tab to say so on. */
          ...(mechanisms.length ? [{ id: "mechanisms", label: "Mechanisms", term: "mechanism" as const, count: mechanisms.length }] : []),
          ...(components.length || !mechanisms.length ? [{ id: "components", label: "Components", term: "component" as const, count: components.length }] : []),
        ]
      : [
          ...(through.length ? [{ id: "features", label: "Features", term: "feature" as const, count: through.length }] : []),
          /* One nothing follows keeps a tab to say so on. */
          ...(capabilities.length || !through.length
            ? [{ id: "capabilities", label: "Capabilities", term: "capability" as const, count: capabilities.length }]
            : []),
        ]),
    { id: "evidence", label: "Evidence", term: "evidence", count: placesOf(rule) },
    ...(gaps.length ? [{ id: GAPS_TAB, label: "Gaps", term: "gap" as const, count: gaps.length }] : []),
    ...feedback.tab,
    ...updates.tab,
  ];
  const tab = currentTab(route, tabs);

  return (
    <DocView title={rule.name} route={route}>
      <DocBody
        here={{ state, kind: "rule", id: rule.id }}
        trail={docTrail(state, rule, <Trail state={state} route={route} />)}
        header={<RuleHeader state={state} rule={rule} />}
        figures={
          <>
            <KeptByStat
              value={followers.length > 1 ? <span className="stat-name">{followers.map((f) => f.words).join(", ")}</span> : followers[0]?.words}
              kept={keptBy(state, rule)}
              evidenced={counts.evidence}
              href={followers.length ? tabHref(followers[0].tab) : undefined}
            />
            <KnownRiskFigure gaps={gaps} notHeld={notHeld} />
          </>
        }
        related={
          <>
            <RelatedGroup label="Concepts" term="concept" items={relatedConcepts(concepts)} />
            <RelatedGroup through label="Features" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup through label="Areas" term="area" items={relatedAreas(areasOfFeatures(state, features))} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="rule" doc={rule} />
        ) : tab === FEEDBACK_TAB ? (
          feedback.body
        ) : tab === UPDATES_TAB ? (
          updates.body
        ) : tab === "features" ? (
          <FeatureFollowers state={state} rule={rule} features={through} />
        ) : tab === "capabilities" ? (
          <Followers state={state} rule={rule} />
        ) : tab === "mechanisms" ? (
          <TechnicalFollowers state={state} rule={rule} kind="mechanism" docs={mechanisms} />
        ) : tab === "components" ? (
          <TechnicalFollowers state={state} rule={rule} kind="component" docs={components} />
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={{ gaps: gaps.map((gap) => ({ gap })) }} />
        ) : (
          <RuleEvidence state={state} rule={rule} />
        )}
      </DocBody>
    </DocView>
  );
}

/*
 * The top of a rule's page, as DocHeader lays out every other doc's: a
 * rule isn't one of DocHeader's kinds, so it's laid out here the same way.
 * Its side and kind, its name and sentence, at reading size; where it comes
 * from, if from outside; and whether it's declared more than once, as a
 * callout under it. Its trail and figures are laid out by DocBody.
 */
function RuleHeader({ state, rule }: { state: DocqetState; rule: Rule }) {
  const findings = duplicatesOf(state, "rule", rule.id);
  const description = rule.description?.trim();
  const written = rule.from.find((f) => f.body.trim());
  return (
    <>
      <PageHeader
        focal
        icon={
          <KindMark term="rule" label={`${SIDE_NAMES[rule.kind]} rule`}>
            <RuleRoundedIcon />
          </KindMark>
        }
        title={rule.name}
        lede={
          <>
            {description ? <InlineMarkdown text={description} /> : written ? <Excerpt text={written.body} lines={3} /> : null}
            <ComesFrom source={rule.source} references={rule.references} />
          </>
        }
      />
      {findings.map((p) => (
        <WarningCallout key={p.message}>{p.message}</WarningCallout>
      ))}
    </>
  );
}

/* Whether an address is one to link to: only http and https, so a doc can't put a script in a link. */
function linkable(url: string | null): url is string {
  if (!url) return false;
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

/*
 * Where a rule from outside comes from, under its sentence: its source, then each
 * document it cites, by name, linking out in a new tab where it has an
 * address. It's why nobody here can just drop it, so it's in sight, not on a
 * tab. A rule with neither is the business's or the team's own.
 */
function ComesFrom({ source, references }: { source: string | null; references: Reference[] }) {
  if (!source && !references.length) return null;
  return (
    <Box component="span" sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 10px", mt: 1, fontSize: 14 }}>
      <Box component="span" sx={{ typography: "overline", color: "text.disabled" }}>
        Comes from
      </Box>
      {source ? (
        <Box component="span" sx={{ color: "text.primary" }}>
          <InlineMarkdown text={source} />
        </Box>
      ) : null}
      {references.map((r, i) => (
        <Box component="span" key={i} sx={{ display: "inline-flex", alignItems: "baseline", gap: "10px" }}>
          {source || i ? (
            <Box component="span" aria-hidden sx={{ color: "text.disabled" }}>
              ·
            </Box>
          ) : null}
          {linkable(r.url) ? (
            <Box
              component="a"
              href={r.url}
              target="_blank"
              rel="noopener noreferrer"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.5,
                color: "primary.main",
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
              }}
            >
              {r.name}
              <OpenInNewRoundedIcon aria-label="opens in a new tab" sx={{ fontSize: 13 }} />
            </Box>
          ) : (
            <span>{r.name}</span>
          )}
        </Box>
      ))}
    </Box>
  );
}
