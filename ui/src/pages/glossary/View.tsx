import { useEffect } from "react";
import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { RingGlyph } from "../../components/maturity/RingGlyph";
import { RiskBars, VERDICT_COLORS } from "../../components/risk/RiskScore";
import { MATURITY_BANDS, MATURITY_LEVELS } from "../../components/maturity/maturity";
import { STABILITY, STABILITY_LEVEL_IDS, levelColor, type StabilityLevelId } from "../../components/stability/stability";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { TERMS, type TermId } from "../../components/term/terms";
import { sectionHref, type Route } from "../../routes";
import { PageHeader, Section, Tabs, View, currentTab, type TabDef } from "../../components/shell/layout";
import { READINESS_BANDS, RISK_BANDS } from "../../state";

/*
 * What Docqet's own words mean, in one place, so a Term's popover isn't the
 * only way to find out: every term, grouped as Docqet's own concept docs
 * group them; then how the figures are worked out, a tab each: maturity from
 * the stability levels, exposure from each gap's risk, and readiness from
 * the two. Each term is anchored by its ID, as `?view=glossary#gap`, so
 * anything can link to it. What each level expects is on the rubric's page.
 */
export default function GlossaryPage({ route }: { route: Route }) {
  const tabs: TabDef[] = [
    { id: "terms", label: "Terms", count: Object.keys(TERMS).length },
    { id: MATURITY_TAB, label: "Maturity & Stability", term: "maturity" },
    { id: EXPOSURE_TAB, label: "Exposure & Risk", term: "exposure" },
    { id: READINESS_TAB, label: "Readiness", term: "readiness" },
  ];
  const tab = currentTab(route.tab === "levels" ? { ...route, tab: levelsTab(window.location.hash) } : route, tabs);

  /* Open at the entry the address names, such as #gap. */
  useEffect(() => {
    const at = window.location.hash.slice(1);
    if (at) document.getElementById(decodeURIComponent(at))?.scrollIntoView();
  }, [tab]);

  return (
    <View title="Glossary">
      <PageHeader title="Glossary" lede="What Docqet's words mean: the terms it labels things with, and how maturity, exposure and readiness are worked out." />
      <Tabs tabs={tabs} current={tab} />
      {tab === MATURITY_TAB ? <MaturityAndStability /> : tab === EXPOSURE_TAB ? <ExposureAndRisk /> : tab === READINESS_TAB ? <Readiness /> : <Terms />}
    </View>
  );
}

/* ——— Terms ——— */

/* The terms in groups, the spaces in the side nav's order: why it exists, then what it does, then how it's built. Any not named here go last. */
const GROUPS: { title: string; ids: TermId[] }[] = [
  { title: "Products and projects", ids: ["product", "project", "contribution"] },
  { title: "The problem space", ids: ["problem-space", "persona", "serves", "uses", "problem", "constraint"] },
  { title: "The solution space: product", ids: ["solution-product", "area", "feature", "capability", "rule", "concept", "initiative"] },
  { title: "The solution space: technical", ids: ["solution-technical", "mechanism", "component", "archetype"] },
  {
    title: "Where intention and reality differ",
    ids: ["open-decision", "gap", "product-gap", "technical-gap", "tradeoff", "unstable-dependency", "risks", "risk", "spread"],
  },
  { title: "Stability and readiness", ids: ["stability", "maturity", "exposure", "rubric", "quality", "outcome", "readiness", "step", "part"] },
  { title: "Evidence", ids: ["evidence"] },
];

/* The tabs of how the figures are worked out. */
const MATURITY_TAB = "maturity";
const EXPOSURE_TAB = "exposure";
const READINESS_TAB = "readiness";

/* The tab an older address to the one tab of all three, `?tab=levels#exposure`, names now, by its anchor. */
const levelsTab = (hash: string) =>
  ["#exposure", "#exposure-bands", "#risk", "#verdicts"].includes(hash) ? EXPOSURE_TAB : hash === "#readiness" ? READINESS_TAB : MATURITY_TAB;

const tabHref = (tab: string, hash: string) => `${sectionHref("glossary", { tab })}#${hash}`;

/* Terms with more elsewhere, and where. */
const MORE_LINKS: Partial<Record<TermId, { href: string; text: string }>> = {
  stability: { href: tabHref(MATURITY_TAB, "stability"), text: "Each level, and what it means" },
  rubric: { href: sectionHref("rubric"), text: "What each level expects, quality by quality" },
  maturity: { href: tabHref(MATURITY_TAB, "maturity"), text: "How it's worked out, and its bands" },
  risk: { href: tabHref(EXPOSURE_TAB, "risk"), text: "How it's worked out, and its verdicts" },
  "unstable-dependency": { href: tabHref(EXPOSURE_TAB, "unstable-dependencies"), text: "How its risk is worked out" },
  exposure: { href: tabHref(EXPOSURE_TAB, "exposure"), text: "How it's worked out, and its bands" },
  readiness: { href: tabHref(READINESS_TAB, "readiness"), text: "How it's worked out, and its bands" },
};

/* Cards in as many columns as fit, each at least `min` wide, or the whole width on a phone. */
const cardGridSx = (min = 300): SystemStyleObject<Theme> => ({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}px, 100%), 1fr))`,
  gap: 1.5,
});

/* A term, a level or a band, on a card of its own. */
const cardSx: SystemStyleObject<Theme> = {
  px: 2,
  py: 1.75,
  fontSize: 13.5,
  lineHeight: 1.55,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: "10px",
  scrollMarginTop: 16,
  "& h3": { mb: 0.75, fontSize: 15 },
};

/* A term's more, ruled off under what it means. */
const termMoreSx: SystemStyleObject<Theme> = { mt: 1, pt: 1, fontSize: 13, color: "text.secondary", borderTop: 1, borderColor: "divider" };

/* A paragraph saying more, at reading width. */
const noteSx: SystemStyleObject<Theme> = { maxWidth: 760, mb: 2, fontSize: 13.5, lineHeight: 1.55, color: "text.secondary" };

/* A heading inside a section. */
const subheadSx: SystemStyleObject<Theme> = { mt: 3, mb: 1, fontSize: 14 };

function Terms() {
  const grouped = new Set(GROUPS.flatMap((g) => g.ids));
  const rest = (Object.keys(TERMS) as TermId[]).filter((id) => !grouped.has(id));
  const groups = rest.length ? [...GROUPS, { title: "More", ids: rest }] : GROUPS;
  return (
    <>
      {groups.map((g) => (
        <Section key={g.title} title={g.title} count={g.ids.length}>
          <Box sx={cardGridSx()}>
            {g.ids.map((id) => (
              <Box
                component="article"
                key={id}
                id={id}
                sx={[cardSx, { "&:target": { borderColor: "primary.main", boxShadow: (t) => t.vars.palette.lit.ring } }]}
              >
                <h3>{TERMS[id].name}</h3>
                <p>{TERMS[id].means}</p>
                {TERMS[id].more ? (
                  <Box component="p" sx={termMoreSx}>
                    {TERMS[id].more}
                  </Box>
                ) : null}
                {MORE_LINKS[id] ? (
                  <Box component="p" sx={termMoreSx}>
                    <Box component="a" href={MORE_LINKS[id].href} sx={{ color: "primary.main", textDecoration: "none" }}>
                      {MORE_LINKS[id].text}
                    </Box>
                  </Box>
                ) : null}
              </Box>
            ))}
          </Box>
        </Section>
      ))}
    </>
  );
}

/* ——— Maturity, exposure and readiness ——— */

/* What each maturity band tells whoever is looking, as MaturityDetails says it. */
const BAND_SUMMARIES: Record<StabilityLevelId, string> = {
  prototype: "Early days. Much of it is still being explored, and could change completely or be dropped.",
  alpha: "Taking shape. Some of it works, but much is still changing often, so expect bugs and breaking changes.",
  beta: "Firming up. Enough of it is settled or stable for real use, while other parts are still changing.",
  ga: "Well established. Most of it is stable and supported, while any newer parts settle in.",
};

function MaturityAndStability() {
  return (
    <>
      <Section id="stability" title="Stability" term="stability" note={TERMS.stability.means}>
        <Box component="p" sx={noteSx}>
          Each capability declares one level, and only people change it. A draft is declared and not started, so it claims nothing. What each level expects,
          quality by quality, is on <a href={sectionHref("rubric")}>the rubric</a>.
        </Box>
        <TableContainer sx={{ maxWidth: 760, mb: 1 }}>
          <Table aria-label="Each stability level and what it means">
            <TableHead>
              <TableRow>
                <TableCell>Level</TableCell>
                <TableCell>What it means</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {STABILITY_LEVEL_IDS.map((id) => (
                <TableRow key={id}>
                  <TableCell>
                    <StabilityMark level={id} statement={false} />
                  </TableCell>
                  <TableCell>{STABILITY[id].summary}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>

      <Section
        id="maturity"
        title="Maturity"
        note="How far along the work is: its capabilities' stability, taken together. It's about the whole, not each part, and says how far along the work is, not whether to rely on it: that's readiness."
      >
        <Box component="p" sx={noteSx}>
          A feature's maturity is the average of its capabilities' scores, each weighted by its level, drafts left out. A capability counts once, at its
          declared level, whichever projects contribute to it. An area's and a project's come from their features, each weighted as a capability in its band
          would be. Starting new work lowers it without anything getting worse, and 100% isn't the goal.
        </Box>
        <TableContainer sx={narrowTableSx}>
          <Table aria-label="Each level's score and weight">
            <TableHead>
              <TableRow>
                <TableCell>Level</TableCell>
                <TableCell align="right">Score</TableCell>
                <TableCell align="right">Weight</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {STABILITY_LEVEL_IDS.map((id) => (
                <TableRow key={id}>
                  <TableCell>
                    <StabilityMark level={id} statement={false} />
                  </TableCell>
                  <TableCell align="right">{MATURITY_LEVELS[id].score}</TableCell>
                  <TableCell align="right">{MATURITY_LEVELS[id].weight}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Box component="h3" id="bands" sx={subheadSx}>
          Bands
        </Box>
        <Box component="p" sx={noteSx}>
          Each quarter of the scale is a band, named for the level it's closest to. A band says what to expect from the whole, never from every part.
        </Box>
        <Box sx={cardGridSx(240)}>
          {STABILITY_LEVEL_IDS.map((id, i) => (
            <Box component="article" key={id} sx={bandSx}>
              <RingGlyph progress={i * 25 + 12} size={44} />
              <div>
                <Box component="h3" sx={levelColor(id)}>
                  {MATURITY_BANDS[id]}
                </Box>
                <Box component="span" sx={bandRangeSx}>
                  {i * 25}–{i === 3 ? 100 : i * 25 + 24}% · named for {STABILITY[id].name}
                </Box>
                <p>{BAND_SUMMARIES[id]}</p>
              </div>
            </Box>
          ))}
        </Box>
      </Section>
    </>
  );
}

/* Each part of a gap's risk, and the steps or factors its values give, most first. */
const RISK_PARTS: { part: string; values: string }[] = [
  { part: "Impact", values: "damaging 4, blocking 3, inconvenient 2, negligible 1" },
  { part: "Likelihood", values: "certain 1, expected ¾, possible ½, unlikely ¼" },
  { part: "Reach", values: "all 1, most ¾, some ½, few ¼" },
  { part: "Level weight", values: "GA 6, Beta 4, Alpha 3, Prototype 2, draft 0" },
  { part: "Claim factor, where it breaks one", values: "GA 1.5, Beta 1.25, Alpha 1.125, Prototype 1" },
];

/* An unstable dependency's score, by the level of the capability that depends and the level it depends on; null where it's none. */
const DEPENDENCY_SCORES: { level: StabilityLevelId; on: (number | null)[] }[] = [
  { level: "alpha", on: [32, 22, null, null] },
  { level: "beta", on: [46, 36, 22, null] },
  { level: "ga", on: [66, 56, 42, 18] },
];

function ExposureAndRisk() {
  return (
    <>
      <Section id="risk" title="Risk" term="risk" note={TERMS.risk.means}>
        <Box component="p" sx={noteSx}>
          On each capability it shows on, a gap scores what it could do, its impact, likelihood and reach, times how much people rely on what it&rsquo;s in: the
          capability&rsquo;s level, weighed more where the gap breaks a claim that level makes. The product goes on a log scale from 0 to 100, where a certain
          negligible gap reaching everyone on a Prototype is 0 and a certain damaging gap reaching everyone that breaks a claim on GA is 100. Its risk is its
          highest score. A rated open decision is scored the same way, about what its answer could change.
        </Box>
        <TableContainer sx={{ maxWidth: 560, mb: 1 }}>
          <Table aria-label="Each part of a risk and what its values give">
            <TableHead>
              <TableRow>
                <TableCell>Part</TableCell>
                <TableCell>Its values</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {RISK_PARTS.map((r) => (
                <TableRow key={r.part}>
                  <TableCell>{r.part}</TableCell>
                  <TableCell>{r.values}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <Box component="h3" id="verdicts" sx={subheadSx}>
          Verdicts
        </Box>
        <Box component="p" sx={noteSx}>
          A risk&rsquo;s verdict says whether it&rsquo;s OK to leave open at the level it&rsquo;s at, by the third of the scale its score falls in.
        </Box>
        <Box sx={cardGridSx(240)}>
          {RISK_BANDS.map((b, i) => (
            <Box component="article" key={b.id} sx={bandSx}>
              <RiskBars verdict={b.id} size="small" />
              <div>
                <Box component="h3" sx={{ color: VERDICT_COLORS[b.id] }}>
                  {b.name}
                </Box>
                <Box component="span" sx={bandRangeSx}>
                  {b.from}–{i === RISK_BANDS.length - 1 ? 100 : RISK_BANDS[i + 1].from - 1}
                </Box>
                <p>{b.says}</p>
              </div>
            </Box>
          ))}
        </Box>
        <Box component="h3" id="unstable-dependencies" sx={subheadSx}>
          Unstable dependencies
        </Box>
        <Box component="p" sx={noteSx}>
          {TERMS["unstable-dependency"].means} It&rsquo;s scored as a gap is: what a change would cost is always inconvenient, for most, and how likely it is
          comes from the level depended on, certain for a draft, expected on a Prototype, possible on an Alpha and unlikely on a Beta.
        </Box>
        <TableContainer sx={narrowTableSx}>
          <Table aria-label="An unstable dependency's score, by the level that depends and the level depended on">
            <TableHead>
              <TableRow>
                <TableCell>Depends at</TableCell>
                <TableCell align="right">On a draft</TableCell>
                {STABILITY_LEVEL_IDS.slice(0, 3).map((id) => (
                  <TableCell key={id} align="right">
                    {STABILITY[id].name}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {DEPENDENCY_SCORES.map((r) => (
                <TableRow key={r.level}>
                  <TableCell>
                    <StabilityMark level={r.level} statement={false} />
                  </TableCell>
                  {r.on.map((score, i) => (
                    <TableCell key={i} align="right">
                      {score ?? "–"}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>

      <Section id="exposure" title="Exposure" note={TERMS.exposure.means}>
        <Box component="p" sx={noteSx}>
          Each gap has a risk on each capability it&rsquo;s on, from 0 to 100. Each capability starts from its worst gap or rated decision. Its other gaps can
          raise the score but never push it into a worse verdict, so a capability whose gaps are all acceptable stays acceptable, and closing the worst lowers
          it most. Several capabilities, as in a feature, area, project or what a persona uses, are averaged, GA counting most and drafts not at all.
        </Box>
        <Box component="p" sx={noteSx}>
          A capability at Alpha or later counts each capability it depends on at a lower level too, as an{" "}
          <a href="#unstable-dependencies">unstable dependency</a>, so promoting a capability lowers the exposure of those that depend on it.
        </Box>
        <Box component="p" sx={noteSx}>
          It isn&rsquo;t stability. Stability says how much people can count on each capability, as its team declares it; exposure says what the gaps and open
          questions could cost them, and never changes a level. Promoting a capability can raise its exposure, where its gaps break what the new level promises
          or what it depends on is now less stable than it.
        </Box>
        <Box component="h3" id="exposure-bands" sx={subheadSx}>
          Bands
        </Box>
        <Box component="p" sx={noteSx}>
          Its bands are risk&rsquo;s <a href="#verdicts">verdicts</a>, from its score alone, so the two always agree. Across several capabilities it&rsquo;s an
          average, so one unacceptable gap among many is a smaller share: what drags it most still names it.
        </Box>
      </Section>
    </>
  );
}

function Readiness() {
  return (
    <>
      <Section id="readiness" title="Readiness" term="readiness" note={TERMS.readiness.means}>
        <Box component="p" sx={noteSx}>
          {TERMS.readiness.more}
        </Box>
        <Box component="p" sx={noteSx}>
          It's a recommendation, and you're the judge. Every page lists its steps by part, one level down, each with its potential, how ready it could be with
          all of the part settled, and its next step: promoting a capability, or a feature&rsquo;s or area&rsquo;s capabilities, to their next level, closing a
          gap, or answering a rated open decision. Promoting one counts what it does for those that depend on it too. They're what could be done, not a finish
          line. A draft is not started, and never counts.
        </Box>
        <TableContainer sx={narrowTableSx}>
          <Table aria-label="Readiness bands">
            <TableHead>
              <TableRow>
                <TableCell>Readiness</TableCell>
                <TableCell align="right">From</TableCell>
                <TableCell>What it recommends</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {READINESS_BANDS.map((b) => (
                <TableRow key={b.name}>
                  <TableCell>{b.name}</TableCell>
                  <TableCell align="right">{b.from}%</TableCell>
                  <TableCell>{b.says}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Section>
    </>
  );
}

/* A small reference table, no wider than it needs. */
const narrowTableSx: SystemStyleObject<Theme> = { maxWidth: 420, mb: 1 };

/* A band: its ring, then its name, its range and what it says. */
const bandSx: SystemStyleObject<Theme> = { ...cardSx, display: "flex", alignItems: "flex-start", gap: 1.75, "& h3": { mb: 0, fontSize: 15 } };

const bandRangeSx: SystemStyleObject<Theme> = { display: "block", mb: 0.75, fontSize: 12, color: "text.disabled" };
