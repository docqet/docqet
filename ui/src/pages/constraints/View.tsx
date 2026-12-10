// docqet:implements capability:view-constraints
import Box from "@mui/material/Box";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import { Excerpt, InlineMarkdown } from "../../components/markdown/Markdown";
import { Term } from "../../components/term/Term";
import { plural } from "../../components/names";
import { TechnicalList } from "../../components/Technical";
import { byFeature, capabilitiesById, find, gapsById, type Constraint, type DocqetState, type Evidence, type Reference } from "../../state";
import { type Route } from "../../routes";
import { Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { DocHeader, docTrail, DocView, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityList } from "../../components/doc/CapabilityList";
import { RuleList } from "../../components/doc/RuleList";
import { KeptByStat, KnownRiskFigure } from "../../components/doc/Kept";
import { FollowedEvidence, Followers } from "../../components/doc/Followers";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";
import { GAPS_TAB, GapsTab } from "../../components/doc/Open";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedFeatures, relatedInitiatives, relatedProblems } from "../../components/doc/Related";
import { Trail } from "../../components/doc/Trail";

/* A constraint's page, or what shows when it isn't in the projects showing. */
export default function ConstraintView({ state, id, route }: { state: DocqetState; id: string; route: Route }) {
  const constraint = find(state.constraints, id);
  if (!constraint) return <Missing kind="constraint" id={id} />;
  return <ConstraintPage constraint={constraint} route={route} {...docGo(state)} />;
}

/* How many places are evidence for something: annotated as implementing it, or as verifying it. */
const placesOf = (evidence: Evidence) => evidence.implements.length + evidence.verifies.length;

/*
 * A constraint, a rule that comes from outside, laid out as a rule's page
 * is: under Constraints, its name, the start of its body, and where it
 * comes from, with each document it cites, linking to it where there's a
 * link; then how many things keep to it, the capabilities that follow it
 * and whatever respects it, with how many with evidence, and how many
 * known gaps say it isn't held yet. Beside its tabs, always in sight, the
 * problems subject to it, the areas and features of the capabilities it
 * bears on, and the initiatives they're in. Its tabs: what it is, and why;
 * its capabilities, those that follow it, each with its standing, as a rule's
 * page lists them, then those that keep to it through what respects it; the
 * rules, mechanisms and components that respect it, each a tab when there
 * are any; its evidence; and its known gaps, when it has any. One nothing
 * keeps to says so.
 */
export function ConstraintPage({ constraint, route, ...go }: DocPageProps & { constraint: Constraint }) {
  const { state } = go;
  const followers = capabilitiesById(state, constraint.followers);
  const rules = constraint.rules.flatMap((id) => find(state.rules, id) ?? []);
  const mechanisms = constraint.mechanisms.flatMap((id) => find(state.mechanisms, id) ?? []);
  const components = constraint.respectedBy
    .filter((ref) => ref.startsWith("component:"))
    .flatMap((ref) => find(state.components, ref.slice("component:".length)) ?? []);
  const problems = constraint.problems.flatMap((id) => find(state.problems, id) ?? []);
  const capabilities = capabilitiesById(state, constraint.capabilities);
  /* What it bears on through what respects it, rather than by following it. */
  const through = capabilities.filter((c) => !constraint.followers.includes(c.id));
  const features = byFeature(state, constraint.capabilities).flatMap((g) => g.feature ?? []);
  const areas = areasOfFeatures(state, features);
  const name = constraint.name;
  const notHeld = followers.filter((c) => constraint.standings[c.id] === "gap");
  const gaps = gapsById(state, constraint.gaps);
  const places = placesOf(constraint.evidence);
  /* What respects it, each with its evidence. */
  const respecters = [...rules, ...mechanisms, ...components];
  const kept = followers.length + respecters.length;
  const evidenced = followers.filter((c) => constraint.standings[c.id] === "evidence").length + respecters.filter((k) => placesOf(k.evidence)).length;
  const keptBy = [
    plural(followers.length, "capability", "capabilities"),
    plural(rules.length, "rule", "rules"),
    plural(mechanisms.length, "mechanism", "mechanisms"),
    plural(components.length, "component", "components"),
  ].filter((p) => !p.startsWith("0 "));
  const written = constraint.from.filter((f) => f.body.trim());
  const tabs: TabDef[] = [
    ABOUT_TAB,
    { id: "capabilities", label: "Capabilities", term: "capability", count: followers.length + through.length },
    ...(rules.length ? [{ id: "rules", label: "Rules", term: "rule" as const, count: rules.length }] : []),
    ...(mechanisms.length ? [{ id: "mechanisms", label: "Mechanisms", term: "mechanism" as const, count: mechanisms.length }] : []),
    ...(components.length ? [{ id: "components", label: "Components", term: "component" as const, count: components.length }] : []),
    { id: "evidence", label: "Evidence", term: "evidence", count: places },
    ...(gaps.length ? [{ id: GAPS_TAB, label: "Gaps", term: "gap" as const, count: gaps.length }] : []),
  ];
  const landing = landingTab(tabs, aboutIsEmpty("constraint", constraint, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={name} route={route}>
      <DocBody
        here={{ state, kind: "constraint", id: constraint.id }}
        trail={docTrail(state, constraint, <Trail state={state} route={route} />)}
        header={
          <DocHeader
            state={state}
            kind="constraint"
            doc={constraint}
            lede={
              <>
                {written.length === 1 ? <Excerpt text={written[0].body} lines={3} /> : null}
                <ComesFrom source={constraint.source} references={constraint.references} />
              </>
            }
          />
        }
        figures={
          <>
            <KeptByStat
              value={keptBy.length > 1 ? <span className="stat-name">{keptBy.join(", ")}</span> : keptBy[0]}
              kept={kept}
              evidenced={evidenced}
              href={tabHref(
                followers.length || through.length || !respecters.length
                  ? "capabilities"
                  : rules.length
                    ? "rules"
                    : mechanisms.length
                      ? "mechanisms"
                      : "components",
              )}
            />
            <KnownRiskFigure gaps={gaps} notHeld={notHeld.length} />
          </>
        }
        related={
          <>
            <RelatedGroup label="Subject to it" term="problem" items={relatedProblems(problems)} />
            <RelatedGroup through label="Features" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup through label="Areas" term="area" items={relatedAreas(areas)} />
            <RelatedGroup through label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="constraint" doc={constraint} />
        ) : tab === "capabilities" ? (
          <>
            <Followers
              state={state}
              followed={constraint}
              capabilities={constraint.followers}
              empty={
                respecters.length
                  ? "No capability showing follows it itself. What respects it keeps to it."
                  : "No capability showing follows it, and nothing respects it yet: nothing says the software keeps to it."
              }
            />
            {through.length ? (
              <Section
                title="Kept to through others"
                term="capability"
                count={through.length}
                note="Capabilities that keep to it without following it themselves: through a rule they follow that respects it, or what they're built on."
              >
                <CapabilityList state={state} capabilities={through} name="through" />
              </Section>
            ) : null}
          </>
        ) : tab === "rules" ? (
          <Section title={<Term id="rule">Rules</Term>} note="The business's own promises that keep to it.">
            <RuleList state={state} rules={rules} />
          </Section>
        ) : tab === "mechanisms" ? (
          <Section title={<Term id="mechanism">Mechanisms</Term>} note="How it's built to keep to it.">
            <TechnicalList kind="mechanism" docs={mechanisms} empty="No mechanism respects it yet." />
          </Section>
        ) : tab === "components" ? (
          <Section title={<Term id="component">Components</Term>} note="Parts of the code built to keep to it.">
            <TechnicalList kind="component" docs={components} empty="No component respects it yet." />
          </Section>
        ) : tab === GAPS_TAB ? (
          <GapsTab state={state} open={{ gaps: gaps.map((gap) => ({ gap })) }} />
        ) : (
          <FollowedEvidence state={state} followed={constraint} kind="constraint" />
        )}
      </DocBody>
    </DocView>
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
 * Where a constraint comes from, under its sentence: its source, then each
 * document it cites, by name, linking out in a new tab where it has an
 * address. It's what makes it a constraint, so it's in sight, not on a tab.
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
