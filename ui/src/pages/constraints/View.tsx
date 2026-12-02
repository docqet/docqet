// docqet:implements capability:view-constraints
import Box from "@mui/material/Box";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import { Excerpt, InlineMarkdown } from "../../components/markdown/Markdown";
import { Term } from "../../components/term/Term";
import { plural } from "../../components/names";
import { TechnicalRows } from "../../components/Technical";
import { byFeature, capabilitiesById, find, gapsById, type Constraint, type DocqetState, type Evidence, type Reference } from "../../state";
import { type Route } from "../../routes";
import { Empty, Section, Tabs, currentTab, type TabDef } from "../../components/shell/layout";
import { cardSx, DocHeader, DocView, docGo, tabHref, type DocPageProps } from "../../components/doc/DocPage";
import { ABOUT_TAB, About, aboutIsEmpty, landingTab } from "../../components/doc/About";
import { CapabilityTable } from "../../components/doc/CapabilityTable";
import { RuleList } from "../../components/doc/RuleList";
import { KeptByStat, KnownGapsStat } from "../../components/doc/Kept";
import { FollowedEvidence, Followers } from "../../components/doc/Followers";
import { Missing } from "../../components/doc/Missing";
import { initiativesOf } from "../../components/Initiatives";
import { relatedGaps } from "../../components/left/LeftDoc";
import { DocBody, RelatedGroup, areasOfFeatures, relatedAreas, relatedFeatures, relatedInitiatives, relatedProblems } from "../../components/doc/Related";
import { Trail } from "../../components/doc/Trail";
import { hereOf } from "../../components/doc/DocMap";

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
 * bears on, the initiatives they're in, and its known gaps. Its tabs: what
 * it is, and why; the capabilities that follow it, each with its standing,
 * as a rule's page lists them; the rules, mechanisms and components that
 * respect it, with the capabilities they bring it to bear on; and its
 * evidence. One nothing keeps to says so.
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
    { id: "followers", label: "Followed by", term: "capability", count: followers.length },
    { id: "respects", label: "Respected by", term: "rule", count: respecters.length },
    { id: "evidence", label: "Evidence", term: "evidence", count: places },
  ];
  const landing = landingTab(tabs, aboutIsEmpty("constraint", constraint, go));
  const tab = currentTab(route, tabs, landing);
  return (
    <DocView title={name} route={route}>
      <DocBody
        header={
          <DocHeader
            state={state}
            kind="constraint"
            doc={constraint}
            trail={<Trail state={state} route={route} />}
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
              href={tabHref(followers.length || !respecters.length ? "followers" : "respects")}
            />
            <KnownGapsStat gaps={gaps.length} notHeld={notHeld.length} href={tabHref("followers")} />
          </>
        }
        here={hereOf("constraint", constraint.name)}
        related={
          <>
            <RelatedGroup label="Subject to it" term="problem" items={relatedProblems(problems)} />
            <RelatedGroup label="Features" term="feature" items={relatedFeatures(features)} />
            <RelatedGroup label="Areas" term="area" items={relatedAreas(areas)} />
            <RelatedGroup label="Initiatives" term="initiative" items={relatedInitiatives(state, initiativesOf(state, capabilities))} />
            <RelatedGroup label="Gaps" term="gap" items={relatedGaps(gaps)} />
          </>
        }
      >
        <Tabs tabs={tabs} current={tab} landing={landing} />
        {tab === ABOUT_TAB.id ? (
          <About {...go} kind="constraint" doc={constraint} />
        ) : tab === "followers" ? (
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
        ) : tab === "respects" ? (
          <>
            {rules.length ? (
              <Section title={<Term id="rule">Rules</Term>} count={rules.length} note="The business's own promises that keep to it.">
                <RuleList state={state} rules={rules} />
              </Section>
            ) : null}
            {mechanisms.length ? (
              <Section title={<Term id="mechanism">Mechanisms</Term>} count={mechanisms.length} note="How it's built to keep to it.">
                <Box sx={cardSx}>
                  <TechnicalRows state={state} docs={mechanisms} />
                </Box>
              </Section>
            ) : null}
            {components.length ? (
              <Section title={<Term id="component">Components</Term>} count={components.length} note="Parts of the code built to keep to it.">
                <Box sx={cardSx}>
                  <TechnicalRows state={state} docs={components} />
                </Box>
              </Section>
            ) : null}
            {respecters.length && through.length ? (
              <Section
                title="What they bring it to"
                term="capability"
                count={through.length}
                note="The capabilities that keep to it through these, following a rule that respects it or built on what does, without following it themselves."
              >
                <CapabilityTable state={state} capabilities={through} features />
              </Section>
            ) : null}
            {!respecters.length ? <Empty>Nothing respects it yet: no rule, mechanism or component says it keeps to it.</Empty> : null}
          </>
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
