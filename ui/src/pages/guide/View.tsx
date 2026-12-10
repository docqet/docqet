import { useEffect, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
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
import { STABILITY, STABILITY_LEVEL_IDS, levelColor } from "../../components/stability/stability";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { FromGuide, GuideSummary } from "../../components/guide/FromGuide";
import { ReadError, useDelayed } from "../../components/ReadFallback";
import { Term } from "../../components/term/Term";
import { useGuide, type TermRef } from "../../guide";
import type { GuideResource } from "../../services/docqet/guide";
import { guideHref, termHref, type Route } from "../../routes";
import { Empty, PageHeader, Section, View } from "../../components/shell/layout";
import { READINESS_BANDS, RISK_BANDS } from "../../state";
import { Flow } from "./components/Flow";
import { TermPage } from "./components/TermPage";

/*
 * Docqet's guide, a page for each of its words, as `/guide/gap`, so a
 * word's popover can link to all it says: what it means, at length, and for
 * a doc type, how to choose, write and revisit one. `/guide` is where
 * choosing what to write starts. The guide's own side nav, in place of the
 * app's, lists every word by category (see GuideNav). Where a word is a
 * figure, such as maturity or readiness, its page also says how it's worked
 * out: what the words mean comes from the guide; the figures' numbers are
 * the UI's own, the same the server works them out with. What each level
 * expects is on the rubric's page. Once the Glossary, then a page of tabs:
 * their addresses lead to the word they were at (see upgradedHref).
 */
export default function GuidePage({ route }: { route: Route }) {
  const read = useGuide();
  const g = read.guide;
  const term = route.kind === "section" ? (route.term ?? null) : null;

  /* Open at the value the address names, such as #impact-blocking, once it's there; otherwise at the top of the word's page. */
  useEffect(() => {
    const at = decodeURIComponent(window.location.hash.slice(1));
    const el = at ? document.getElementById(at) : null;
    if (el) el.scrollIntoView();
    else document.querySelector("[data-view]")?.scrollTo(0, 0);
  }, [term, g]);

  if (!g)
    return (
      <View title="Guide">
        <PageHeader title="Guide" />
        <Loading failed={read.failed} retry={read.retry} />
      </View>
    );
  if (term === null)
    return (
      <View title="Guide">
        <Start g={g} />
      </View>
    );
  const t = g.terms[term];
  if (!t)
    return (
      <View title="Guide">
        <PageHeader title="Guide" />
        <Empty>
          The guide has no word <code>{term}</code>. <a href={guideHref()}>Where to start</a>, or choose one from the side.
        </Empty>
      </View>
    );
  const Figure = FIGURES[term];
  return (
    <View title={`${t.name} · Guide`}>
      <TermPage g={g} term={t} link={termHref}>
        {Figure ? (
          <Box component="section" aria-label="How it's worked out" sx={{ mt: 3.5 }}>
            <Box component="h2" sx={{ mb: 1.5, typography: "overline", fontSize: 12, lineHeight: 1.6, color: "text.disabled" }}>
              How it&rsquo;s worked out
            </Box>
            <Figure />
          </Box>
        ) : null}
      </TermPage>
    </View>
  );
}

/* While the guide is read: a page's shapes, after a moment; or, if it failed, what couldn't load, with a retry. */
function Loading({ failed, retry }: { failed: boolean; retry: () => void }) {
  const slow = useDelayed(!failed);
  if (failed) return <ReadError what="Docqet's guide" onRetry={retry} />;
  return (
    <Box aria-busy="true" sx={{ visibility: slow ? "visible" : "hidden", display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Skeleton variant="text" width={220} height={28} />
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} variant="rounded" height={140} />
      ))}
    </Box>
  );
}

/*
 * Where choosing what to write, if anything, starts: the questions every
 * doc's choosing begins with, whose answers lead to a group of docs, whose
 * page says which doc it is.
 * docqet:implements capability:decide-what-to-write
 */
function Start({ g }: { g: GuideResource }) {
  return (
    <>
      <PageHeader
        title="Guide"
        lede="What Docqet's words mean, and how to decide what to write. Choosing starts here: ask each question in order, and the first yes decides."
      />
      <Section id="choosing" title="Choosing what to write">
        <Box sx={{ maxWidth: 760, fontSize: 13.5, lineHeight: 1.55 }}>
          <Flow g={g} steps={g.choosing} link={termHref} />
          <Box component="p" sx={[noteSx, { mt: 2.5 }]}>
            Each group of docs then has its own questions, which say which doc it is, and each doc type&rsquo;s page says how to write one and when to revisit
            it. Every word has a page of its own, listed at the side.
          </Box>
        </Box>
      </Section>
    </>
  );
}

/* ——— Maturity, exposure and readiness ——— */

/* A value's summary and what more it says, as one passage. */
const SummaryAndMore = ({ of }: { of: TermRef }) => <FromGuide of={of}>{(w) => [w.summary, w.expanded].filter(Boolean).join(" ")}</FromGuide>;

/* What the stability levels are, each with what it means. */
function StabilityFigure() {
  return (
    <>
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
                <TableCell>
                  <GuideSummary of={`stability/${id}`} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
}

/* Each level's rise and declared score, then the bands maturity falls in. */
function MaturityFigure() {
  return (
    <>
      <TableContainer sx={narrowTableSx}>
        <Table aria-label="Each level's rise and declared score">
          <TableHead>
            <TableRow>
              <TableCell>Level</TableCell>
              <TableCell align="right">Rise</TableCell>
              <TableCell align="right">Declared score</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {STABILITY_LEVEL_IDS.map((id, i) => (
              <TableRow key={id}>
                <TableCell>
                  <StabilityMark level={id} statement={false} />
                </TableCell>
                <TableCell align="right">{MATURITY_LEVELS[id].score - (i ? MATURITY_LEVELS[STABILITY_LEVEL_IDS[i - 1]].score : 0)}</TableCell>
                <TableCell align="right">{MATURITY_LEVELS[id].score}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Box component="h3" id="bands" sx={subheadSx}>
        Bands
      </Box>
      <Box component="p" sx={noteSx}>
        <SummaryAndMore of="maturity-band" />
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
              <p>
                <SummaryAndMore of={`maturity-band/${id}`} />
              </p>
            </div>
          </Box>
        ))}
      </Box>
    </>
  );
}

/* Each part of a gap's risk, and the factors its values give, most first. */
const RISK_PARTS: { part: TermRef; values: string }[] = [
  { part: "impact", values: "damaging 1, blocking 0.7, inconvenient 0.4, negligible 0.1" },
  { part: "likelihood", values: "certain 1, expected ¾, possible ½, unlikely ¼" },
  { part: "reach", values: "all 1, most ¾, some ½, few ¼" },
];

/* What a risk's score is made of, its verdicts, and what it puts at stake. */
function RiskFigure() {
  return (
    <>
      <Box component="p" sx={noteSx}>
        A gap&rsquo;s risk is what it could do, from its ratings alone: impact × likelihood × reach × 100, rounded, so a certain damaging gap reaching everyone
        is 100. It&rsquo;s the same on every capability it&rsquo;s on, and no level changes it: the outcomes a gap leaves unmet cost maturity instead, so
        nothing is counted twice. It counts toward exposure only where what it&rsquo;s on is started. A rated open decision is scored the same way, about what
        its answer could change.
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
                <TableCell>
                  <Term id={r.part} />
                </TableCell>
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
        <GuideSummary of="verdict" /> Each is a third of the scale.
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
              <p>
                <GuideSummary of={`verdict/${b.id}`} />
              </p>
            </div>
          </Box>
        ))}
      </Box>
      <Box component="h3" id="at-stake" sx={subheadSx}>
        What&rsquo;s at stake
      </Box>
      <Box component="p" sx={noteSx}>
        What a risk puts at stake is its score squared, as a share: 20 puts 4% at stake, 50 puts 25%, 70 puts 49%, and 100, counted as 99.5, puts 99%, so no
        risk takes everything. So a few serious gaps weigh far more than many small ones.
      </Box>
    </>
  );
}

/* How exposure weighs each capability's share at stake. */
function ExposureFigure() {
  return (
    <>
      <Box component="p" sx={noteSx}>
        In numbers: each capability is weighed by what its level declares, Prototype 15 to GA 100, and the share at stake they average to is turned back into a
        score as 100 × its square root.
      </Box>
    </>
  );
}

/* The three parts of what's missing from 100% readiness, each averaged across the started capabilities it counts. */
const READINESS_PARTS: { part: string; is: string; back: string }[] = [
  {
    part: "Short of GA",
    is: `100 less what each capability's level declares: ${STABILITY_LEVEL_IDS.map((id) => `${STABILITY[id].name} ${100 - MATURITY_LEVELS[id].score}`).join(", ")}`,
    back: "Promoting",
  },
  { part: "Outcomes unmet", is: "What each level declares, less what the capability earns", back: "Closing gaps and answering decisions" },
  { part: "At stake", is: "What each capability earns × its share at stake", back: "Closing gaps, answering rated decisions, rating them lower" },
];

/* The parts of what's missing from 100% readiness, and the bands it falls in. */
function ReadinessFigure() {
  return (
    <>
      <TableContainer sx={{ maxWidth: 640, mb: 1 }}>
        <Table aria-label="What's missing from 100% readiness">
          <TableHead>
            <TableRow>
              <TableCell>Part</TableCell>
              <TableCell>What it is</TableCell>
              <TableCell>What gives it back</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {READINESS_PARTS.map((r) => (
              <TableRow key={r.part}>
                <TableCell>{r.part}</TableCell>
                <TableCell>{r.is}</TableCell>
                <TableCell>{r.back}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TableContainer sx={{ maxWidth: 640, mb: 1 }}>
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
                <TableCell>
                  <GuideSummary of={`readiness-band/${b.name.toLowerCase()}`} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  );
}

/* How each word that's a figure is worked out, on its page. */
const FIGURES: Record<string, () => ReactNode> = {
  stability: StabilityFigure,
  maturity: MaturityFigure,
  risk: RiskFigure,
  exposure: ExposureFigure,
  readiness: ReadinessFigure,
};

/* Cards in as many columns as fit, each at least `min` wide, or the whole width on a phone. */
const cardGridSx = (min = 300): SystemStyleObject<Theme> => ({
  display: "grid",
  gridTemplateColumns: `repeat(auto-fill, minmax(min(${min}px, 100%), 1fr))`,
  gap: 1.5,
});

/* A level or a band, on a card of its own. */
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

/* A paragraph saying more, at reading width. */
const noteSx: SystemStyleObject<Theme> = { maxWidth: 760, mb: 2, fontSize: 13.5, lineHeight: 1.55, color: "text.secondary" };

/* A heading inside a section. */
const subheadSx: SystemStyleObject<Theme> = { mt: 3, mb: 1, fontSize: 14 };

/* A small reference table, no wider than it needs. */
const narrowTableSx: SystemStyleObject<Theme> = { maxWidth: 420, mb: 1 };

/* A band: its ring, then its name, its range and what it says. */
const bandSx: SystemStyleObject<Theme> = { ...cardSx, display: "flex", alignItems: "flex-start", gap: 1.75, "& h3": { mb: 0, fontSize: 15 } };

const bandRangeSx: SystemStyleObject<Theme> = { display: "block", mb: 0.75, fontSize: 12, color: "text.disabled" };
