// docqet:implements capability:view-rules
import type { ReactNode } from "react";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import { ConceptChips } from "../../components/Concepts";
import { plural } from "../../components/names";
import { Excerpt, InlineMarkdown } from "../../components/markdown/Markdown";
import { Term } from "../../components/term/Term";
import { type Route } from "../../routes";
import { KindMark, PageHeader, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { duplicatesOf, find, gapsById, type DocqetState, type Rule } from "../../state";
import { DocView, WarningCallout, docGo, docTrail, tabHref, type DocGo } from "../../components/doc/DocPage";
import { ABOUT_TAB, About } from "../../components/doc/About";
import {
  DocBody,
  RelatedGroup,
  areasOfFeatures,
  featuresOfCapabilities,
  relatedAreas,
  relatedConstraints,
  relatedFeatures,
  relatedInitiatives,
} from "../../components/doc/Related";
import { FollowedEvidence, Followers } from "../../components/doc/Followers";
import { placesOf } from "../../components/doc/RuleList";
import { RuleKindChip } from "../../components/doc/RuleKindChip";
import { KeptByStat, KnownRiskFigure } from "../../components/doc/Kept";
import { GAPS_TAB, GapsTab } from "../../components/doc/Open";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";
import { Trail } from "../../components/doc/Trail";

/* A rule's page, or what shows when it isn't in the projects showing. */
export default function RulePage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const rule = find(state.rules, id);
  if (!rule) return <Missing kind="rule" id={id} />;
  return <RuleView rule={rule} route={route} {...docGo(state)} />;
}

/*
 * A rule, laid out as every doc page is, and as a constraint's page is:
 * what must always hold, and does it? First where it sits, under Rules,
 * its name and sentence, then how many capabilities keep to it, with how
 * many with evidence, and how many known gaps say it isn't held yet. Then,
 * beside its tabs, what it's related to: the concepts it's in the words
 * of, the constraints it respects, the features and areas of the
 * capabilities that follow it, and their initiatives. Its first tab is
 * what it is, its fields and body; the rest are the capabilities that
 * follow it, the evidence that it holds, and its known gaps, when it has any.
 */
function RuleView({ rule, route, ...go }: DocGo & { rule: Rule; route: Route }) {
  const { state, onConcept } = go;
  const following = rule.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const features = featuresOfCapabilities(state, following);
  const notHeld = following.filter((c) => rule.standings[c.id] === "gap");
  const gaps = gapsById(state, rule.gaps);
  const withEvidence = following.filter((c) => rule.standings[c.id] === "evidence").length;
  const concepts = rule.concepts.flatMap((cid) => find(state.concepts, cid) ?? []);
  const respects = rule.respects.flatMap((cid) => find(state.constraints, cid) ?? []);
  const places = placesOf(rule);
  const written = rule.from.filter((f) => f.body.trim());
  const description = rule.description?.trim();

  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "capabilities", label: "Capabilities", term: "capability", count: following.length },
    { id: "evidence", label: <Term id="evidence" />, count: places },
    ...(gaps.length ? [{ id: GAPS_TAB, label: "Gaps", term: "gap" as const, count: gaps.length }] : []),
  ];
  const tab = currentTab(route, tabs);

  return (
    <DocView title={rule.name} route={route}>
      <DocBody
        here={{ state, kind: "rule", id: rule.id }}
        trail={docTrail(state, rule, <Trail state={state} route={route} />)}
        header={
          <RuleHeader
            state={state}
            rule={rule}
            lede={description ? <InlineMarkdown text={description} /> : written.length ? <Excerpt text={written[0].body} lines={3} /> : undefined}
          />
        }
        figures={
          <>
            <KeptByStat
              value={plural(following.length, "capability", "capabilities")}
              kept={following.length}
              evidenced={withEvidence}
              href={tabHref("capabilities")}
            />
            <KnownRiskFigure gaps={gaps} notHeld={notHeld.length} />
          </>
        }
        related={
          <>
            {concepts.length ? (
              <RelatedGroup label="Uses" term="concept">
                <ConceptChips concepts={concepts} onOpen={onConcept} />
              </RelatedGroup>
            ) : null}
            <RelatedGroup label="Respects" term="constraint" items={relatedConstraints(respects)} />
            <RelatedGroup through label="Features" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup through label="Areas" term="area" items={relatedAreas(areasOfFeatures(state, features))} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, following))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="rule" doc={rule} />
        ) : tab === "capabilities" ? (
          <Followers state={state} followed={rule} capabilities={rule.capabilities} empty="No capability showing follows this rule yet." />
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={{ gaps: gaps.map((gap) => ({ gap })) }} />
        ) : (
          <FollowedEvidence state={state} followed={rule} kind="rule" />
        )}
      </DocBody>
    </DocView>
  );
}

/*
 * The top of a rule's page, as DocHeader lays out every other doc's: a
 * rule isn't one of DocHeader's kinds, so it's laid out here the same way.
 * Its kind, name, kind of rule and sentence, at reading size; and whether
 * it's declared more than once, as a callout under it. Its trail and
 * figures are laid out by DocBody.
 */
function RuleHeader({ state, rule, lede }: { state: DocqetState; rule: Rule; lede: ReactNode }) {
  const findings = duplicatesOf(state, "rule", rule.id);
  return (
    <>
      <PageHeader
        focal
        icon={
          <KindMark term="rule" label="Rule">
            <RuleRoundedIcon />
          </KindMark>
        }
        title={rule.name}
        marks={rule.kind ? <RuleKindChip kind={rule.kind} /> : undefined}
        lede={lede}
      />
      {findings.map((p) => (
        <WarningCallout key={p.message}>{p.message}</WarningCallout>
      ))}
    </>
  );
}
