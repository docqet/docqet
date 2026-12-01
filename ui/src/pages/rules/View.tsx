// docqet:implements capability:language
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { ConceptChips } from "../../components/Concepts";
import { plural } from "../../components/names";
import { Excerpt, InlineMarkdown } from "../../components/markdown/Markdown";
import { Term } from "../../components/term/Term";
import { ProjectIcon } from "../../components/shell/ProductPicker";
import { type Route } from "../../routes";
import { PageHeader, Stat, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { contradictionsOf, find, projectName, type DocqetState, type Rule } from "../../state";
import { Crumb, DocView, SectionCrumb, docGo, faintSx, tabHref, type DocGo } from "../../components/doc/DocPage";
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
import { placesOf } from "../../components/doc/RuleTable";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";

/* A rule's page, or what shows when it isn't in the projects showing. */
export default function RulePage({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const rule = find(state.rules, id);
  if (!rule) return <Missing kind="rule" id={id} />;
  return <RuleView rule={rule} route={route} {...docGo(state)} />;
}

/*
 * A rule, laid out as every doc page is: what must always hold, and does
 * it? First where it sits, under Rules, its name and sentence, and
 * whether the capabilities that follow it hold to it, each figure saying in
 * a few words why. Then, beside its tabs, what it's related to: the
 * concepts it's in the words of, the constraints it respects, the features
 * and areas of the capabilities that follow it, and their initiatives. Its
 * first tab is what it is, its fields and body; the rest are where it
 * applies and the evidence that it holds.
 */
function RuleView({ rule, route, ...go }: DocGo & { rule: Rule; route: Route }) {
  const { state, onConcept } = go;
  const following = rule.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const features = featuresOfCapabilities(state, following);
  const notHeld = following.filter((c) => rule.standings[c.id] === "gap");
  const held = following.length - notHeld.length;
  const withEvidence = following.filter((c) => rule.standings[c.id] === "evidence").length;
  const concepts = rule.concepts.flatMap((cid) => find(state.concepts, cid) ?? []);
  const respects = rule.respects.flatMap((cid) => find(state.constraints, cid) ?? []);
  const places = placesOf(rule);
  const written = rule.from.filter((f) => f.body.trim());
  const description = rule.from.find((f) => f.description?.trim())?.description;

  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "applies", label: "Applies to", count: following.length },
    { id: "evidence", label: <Term id="evidence" />, count: places },
  ];
  const tab = currentTab(route, tabs);

  return (
    <DocView title={rule.name} route={route}>
      <RuleHeader
        state={state}
        rule={rule}
        lede={description ? <InlineMarkdown text={description} /> : written.length ? <Excerpt text={written[0].body} lines={3} /> : undefined}
        stats={
          <>
            <Stat
              label="Held"
              value={following.length ? `${held} of ${following.length}` : "—"}
              note={
                !following.length
                  ? "Nothing follows it yet"
                  : !held
                    ? "None of them holds to it yet"
                    : withEvidence
                      ? "With evidence"
                      : "On trust: nothing points at it as evidence"
              }
              tone={following.length && !notHeld.length ? "ok" : undefined}
              href={following.length ? tabHref("applies") : undefined}
            />
            <Stat
              label="Not held"
              value={notHeld.length}
              note={notHeld.length ? `A gap says so in ${plural(notHeld.length, "capability", "capabilities")}` : "No gap names it"}
              tone={notHeld.length ? "warn" : undefined}
              href={notHeld.length ? tabHref("applies") : undefined}
            />
          </>
        }
      />
      <DocBody
        related={
          <>
            {concepts.length ? (
              <RelatedGroup label="Uses" term="concept">
                <ConceptChips concepts={concepts} onOpen={onConcept} />
              </RelatedGroup>
            ) : null}
            <RelatedGroup label="Respects" term="constraint" items={relatedConstraints(respects)} />
            <RelatedGroup label="Features" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup label="Areas" term="area" items={relatedAreas(areasOfFeatures(state, features))} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, following))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} />
        {tab === "about" ? (
          <About {...go} kind="rule" doc={rule} />
        ) : tab === "applies" ? (
          <Followers state={state} followed={rule} capabilities={rule.capabilities} empty="No capability showing follows this rule yet." />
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
 * Its trail, Rules, and its project where only one defines
 * it; its kind, name and sentence; its figures; and any contradictions, as
 * a callout under it.
 */
function RuleHeader({ state, rule, lede, stats }: { state: DocqetState; rule: Rule; lede: ReactNode; stats: ReactNode }) {
  const findings = contradictionsOf(state, "rule", rule.id);
  const project = rule.from.length === 1 && state.projects.length > 1 ? projectName(state, rule.from[0].project) : null;
  return (
    <>
      <PageHeader
        trail={
          <>
            <SectionCrumb section="rules" label="Rules" />
            {project ? (
              <>
                <Box component="span" sx={faintSx}>
                  ·
                </Box>
                <Crumb icon={<ProjectIcon size={14} />}>{project}</Crumb>
              </>
            ) : null}
          </>
        }
        kind={
          <>
            <RuleRoundedIcon sx={{ fontSize: 18, color: "text.secondary" }} />
            <Term id="rule" />
          </>
        }
        title={rule.name}
        lede={lede}
        stats={stats}
      />
      {findings.map((p) => (
        <Box
          component="p"
          key={p.message}
          sx={{
            display: "flex",
            alignItems: "flex-start",
            gap: 1,
            mt: -1,
            mb: 2.5,
            px: 1.5,
            py: 1.25,
            fontSize: 13,
            lineHeight: 1.45,
            color: "warning.main",
            bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 9%, transparent)`,
            border: 1,
            borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.warning.main} 30%, transparent)`,
            borderRadius: "8px",
          }}
        >
          <WarningAmberRoundedIcon sx={{ fontSize: 17, flex: "none", mt: "1px" }} />
          {p.message}
        </Box>
      ))}
    </>
  );
}
