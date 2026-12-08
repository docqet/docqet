// docqet:implements capability:view-concepts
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
import { RiskRing } from "../../components/risk/RiskRing";
import { MATURITY_BANDS, MATURITY_LEVELS } from "../../components/maturity/maturity";
import { STABILITY, STABILITY_LEVEL_IDS, levelColor, type StabilityLevelId } from "../../components/stability/stability";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { TERMS, type TermId } from "../../components/term/terms";
import { sectionHref, type Route } from "../../routes";
import { PageHeader, Section, Tabs, View, currentTab, type TabDef } from "../../components/shell/layout";
import { READINESS_BANDS, RISK_BANDS, type RiskBand } from "../../state";

/*
 * What Docqet's own words mean, in one place, so a Term's popover isn't the
 * only way to find out: every term, grouped as Docqet's own concept docs
 * group them; and maturity, exposure and readiness, which are worked out from
 * the stability levels. Each term is anchored by its ID, as
 * `?view=glossary#gap`, so anything can link to it. What each level means,
 * and what it expects, is on the rubric's page.
 */
export default function GlossaryPage({ route }: { route: Route }) {
  const tabs: TabDef[] = [
    { id: "terms", label: "Terms", count: Object.keys(TERMS).length },
    { id: "levels", label: "Maturity and readiness" },
  ];
  const tab = currentTab(route, tabs);

  /* Open at the entry the address names, such as #gap. */
  useEffect(() => {
    const at = window.location.hash.slice(1);
    if (at) document.getElementById(decodeURIComponent(at))?.scrollIntoView();
  }, [tab]);

  return (
    <View title="Glossary">
      <PageHeader title="Glossary" lede="What Docqet's words mean: the terms it labels things with, and how maturity, exposure and readiness are worked out." />
      <Tabs tabs={tabs} current={tab} />
      {tab === "levels" ? <Levels /> : <Terms />}
    </View>
  );
}

/* ——— Terms ——— */

/* The terms in groups, the spaces in the side nav's order: why it exists, then what it does, then how it's built. Any not named here go last. */
const GROUPS: { title: string; ids: TermId[] }[] = [
  { title: "Products and projects", ids: ["product", "project", "contribution"] },
  { title: "The problem space", ids: ["problem-space", "persona", "problem", "constraint"] },
  { title: "The solution space: product", ids: ["solution-product", "area", "feature", "capability", "rule", "concept", "initiative"] },
  { title: "The solution space: technical", ids: ["solution-technical", "mechanism", "component", "archetype"] },
  { title: "Where intention and reality differ", ids: ["open-decision", "gap", "product-gap", "technical-gap", "tradeoff", "risks", "risk", "spread"] },
  { title: "Stability and readiness", ids: ["stability", "maturity", "exposure", "rubric", "quality", "outcome", "readiness", "step", "part"] },
  { title: "Evidence", ids: ["evidence"] },
];

const levelsHref = (hash: string) => `${sectionHref("glossary", { tab: "levels" })}#${hash}`;

/* Terms with more elsewhere, and where. */
const MORE_LINKS: Partial<Record<TermId, { href: string; text: string }>> = {
  stability: { href: sectionHref("rubric"), text: "Each level, and what it expects" },
  rubric: { href: sectionHref("rubric"), text: "What each level expects, quality by quality" },
  maturity: { href: levelsHref("maturity"), text: "How it's worked out, and its bands" },
  exposure: { href: levelsHref("exposure"), text: "How it's worked out, and its bands" },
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

function Levels() {
  return (
    <>
      <Section
        id="maturity"
        title="Maturity"
        note="How far along the work on a feature, area or project is, for planning: how much of the work under way is stable and supported. It's an indication about the whole, not a verdict on each part, and it doesn't say whether people can use it: that's readiness."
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

      <Section id="exposure" title="Exposure" note={TERMS.exposure.means}>
        <Box component="p" sx={noteSx}>
          Each gap has a risk on each capability it&rsquo;s on, from 0 to 100. A capability is exposed to its riskiest gap&rsquo;s share of the most it could
          be: a certain, damaging gap reaching everyone that breaks a claim its level makes. Several capabilities, as in a feature, area, project or what serves
          a persona, count by their level, weighted as in maturity, so exposure on GA counts for most. Drafts don&rsquo;t count. Only the riskiest gap on each
          capability counts, so closing a lesser one doesn&rsquo;t change it.
        </Box>
        <Box component="p" sx={noteSx}>
          It isn&rsquo;t stability: a level is declared, and exposure never changes it. Promoting a capability can raise its exposure, where its gaps break a
          claim the new level makes.
        </Box>
        <Box component="h3" id="exposure-bands" sx={subheadSx}>
          Bands
        </Box>
        <Box component="p" sx={noteSx}>
          Each quarter of the scale is a band. An unacceptable gap on any of its capabilities makes it at least moderate, whatever the share.
        </Box>
        <Box sx={cardGridSx(240)}>
          {RISK_BANDS.map((b, i) => (
            <Box component="article" key={b.id} sx={bandSx}>
              <RiskRing percent={i * 25 + 12} size={44} band={b.id} />
              <div>
                <Box component="h3" sx={{ color: RISK_BAND_COLOR[b.id] }}>
                  {b.name}
                </Box>
                <Box component="span" sx={bandRangeSx}>
                  {b.from}–{i === 3 ? 100 : b.from + 24}%
                </Box>
                <p>{b.says}</p>
              </div>
            </Box>
          ))}
        </Box>
      </Section>

      <Section id="readiness" title="Readiness" term="readiness" note={TERMS.readiness.means}>
        <Box component="p" sx={noteSx}>
          {TERMS.readiness.more}
        </Box>
        <Box component="p" sx={noteSx}>
          It's a recommendation, and you're the judge. Every page lists its steps by part, one level down, each with its potential, how ready it could be with
          all of the part settled, and its next step: promoting a capability, or a feature&rsquo;s or area&rsquo;s capabilities, to their next level, closing a
          gap, or answering a rated open decision. They're what could be done, not a finish line. A draft is not started, and never counts.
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

/* Exposure's band as a color, on the same scale as impact: low neutral, minor the soft yellow, moderate orange, and high the alarm color. */
const RISK_BAND_COLOR: Record<RiskBand["id"], string> = {
  low: "text.disabled",
  minor: "impact.inconvenient",
  moderate: "impact.blocking",
  high: "error.main",
};

/* A small reference table, no wider than it needs. */
const narrowTableSx: SystemStyleObject<Theme> = { maxWidth: 420, mb: 1 };

/* A band: its ring, then its name, its range and what it says. */
const bandSx: SystemStyleObject<Theme> = { ...cardSx, display: "flex", alignItems: "flex-start", gap: 1.75, "& h3": { mb: 0, fontSize: 15 } };

const bandRangeSx: SystemStyleObject<Theme> = { display: "block", mb: 0.75, fontSize: 12, color: "text.disabled" };
