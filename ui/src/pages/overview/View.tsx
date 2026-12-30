// docqet:implements capability:view-problems-at-a-glance component:overview-page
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
import { useEffect, useMemo, type ReactNode } from "react";
import { plural } from "../../components/names";
import { StabilitySpread } from "../../components/stability/StabilitySpread";
import { ExposureStat, KindIcon, MaturityStat, numSx, wideOnlySx } from "../../components/indexParts";
import { LeftLabel, LeftMark, gapKind } from "../../components/left/LeftMark";
import { PersonaAvatar } from "../../components/Personas";
import { ReadinessMark } from "../../components/Readiness";
import { StepSections } from "../../components/steps/Steps";
import { byReadiness } from "../../components/list/cells";
import { clickableSx, rowLink } from "../../components/list/controls";
import { InlineMarkdown } from "../../components/markdown/Markdown";
import { MaturityRing } from "../../components/maturity/MaturityRing";
import type { FigureOf } from "../../components/popovers/FigureParts";
import { ExposureMark, VerdictSpread } from "../../components/risk/RiskScore";
import { RiskLead, UnmetTag, decisionRows, gapRows, type RiskRow } from "../../components/risk/RiskList";
import { ReadError } from "../../components/ReadFallback";
import { Term } from "../../components/term/Term";
import { WarningCallout } from "../../components/doc/DocPage";
import { docHref, sectionHref, type DocKind, type Route } from "../../routes";
import { useStatusFor } from "../../model";
import { Empty, PageHeader, Section, Stat, View } from "../../components/shell/layout";
import {
  failingFindings,
  isExposed,
  ratedDecisions,
  readyShare,
  startedOf,
  docOf,
  type Area,
  type DocqetState,
  type Exposure,
  type Gap,
  type Level,
  type Project,
  type Readiness,
  type RiskAcross,
  projectsChosen,
} from "../../state";

/* What isn't there yet, said quietly: "Nothing started", "None yet". */
const faintSx: SystemStyleObject<Theme> = { color: "text.disabled", fontWeight: 500, fontSize: 13 };

/* A name that cuts off with an ellipsis rather than wrapping. */
const ellipsisSx: SystemStyleObject<Theme> = { minWidth: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" };

/*
 * How the product is doing, at a glance, with no panning: its readiness,
 * whether people can rely on it, then the two parts it's worked out from,
 * its maturity, how far along the work is, and its exposure, what's at
 * stake in what's open. Then the same three by project, with several, by
 * area and by persona; what would make it more ready; and what's at risk.
 * Summary only: what a figure is made of is counted and linked, never listed.
 */
export default function OverviewPage({ state }: { state: DocqetState; route: Route }) {
  const projects = projectsChosen(state);
  const several = projects.length > 1;
  const { maturity, readiness } = state.status;
  /* Open at the section the address names, such as #steps, where the Gaps and Decisions pages link. */
  useEffect(() => {
    const at = window.location.hash.slice(1);
    if (at) document.getElementById(decodeURIComponent(at))?.scrollIntoView();
  }, []);
  /* Findings that fail the check, apart from advisory ones, which never do. */
  const failing = failingFindings(state).length;
  const advisory = state.findings.length - failing;
  const of: FigureOf = { kind: "product", name: state.projects[0]?.product.name ?? "Product" };

  return (
    <View title="Overview">
      <PageHeader
        title="Overview"
        lede={<Lede state={state} />}
        stats={
          <>
            <Stat
              label="Readiness"
              term="readiness"
              value={
                readiness.percent === null ? (
                  <Box component="span" sx={faintSx}>
                    Nothing started
                  </Box>
                ) : (
                  <ReadinessMark readiness={readiness} of={of} />
                )
              }
              note={
                startedOf(readiness)
                  ? `100% less what's missing, from ${plural(startedOf(readiness), "started capability", "started capabilities")}${readiness.notStarted.length ? `, ${readiness.notStarted.length} not started` : ""}`
                  : "Drafts don't count"
              }
            />
            <MaturityStat
              maturity={maturity}
              declared={state.status.declared}
              band={state.status.band}
              count={startedOf(readiness)}
              spread={readiness.levels}
              of={of}
              readiness={readiness}
            />
            <ExposureStat
              exposure={state.status.exposure}
              risk={state.status.risk}
              decisions={state.status.readiness.decisions}
              of={of}
              readiness={readiness}
            />
          </>
        }
      />
      {failing ? (
        <WarningCallout>
          <a href={sectionHref("findings")}>{plural(failing, "finding fails", "findings fail")} the check</a>: duplicates and mistakes to fix
          {advisory ? `, and ${advisory} advisory` : ""}.
        </WarningCallout>
      ) : null}

      {several ? (
        <Section
          title={
            <>
              By <Term id="project">project</Term>
            </>
          }
          count={projects.length}
          note="Each project's part of the product: the capabilities it declares, contributes to or has evidence for."
        >
          <Breakdown>
            {projects.map((p) => (
              <ProjectRow key={p.id} state={state} project={p} />
            ))}
          </Breakdown>
        </Section>
      ) : null}

      {state.areas.length ? (
        <Section
          title={
            <>
              By <Term id="area">area</Term>
            </>
          }
          count={state.areas.length}
          note="Least ready first."
        >
          <AreaRows state={state} />
        </Section>
      ) : null}

      {state.personas.length ? (
        <Section
          title={
            <>
              By <Term id="persona">persona</Term>
            </>
          }
          count={state.personas.length}
          note="How ready, mature and exposed what each of them uses is, least ready first."
        >
          <PersonaRows state={state} />
        </Section>
      ) : null}

      <Section
        id="steps"
        title="Steps"
        term="step"
        note="What would raise readiness most, by kind, with each area's steps of a kind as one row: open one to see each. They're what could be done, not a finish line: what's worth doing is yours to judge."
      >
        <StepSections state={state} readiness={readiness} forRef={null} />
      </Section>

      <Section
        id="exposure"
        title="Exposure"
        term="exposure"
        note="The gaps and open decisions on it, the rated ones counting toward its exposure, and the riskiest of them."
      >
        <ExposureSummary state={state} />
      </Section>
    </View>
  );
}

/* Under the title: how much there is. */
function Lede({ state }: { state: DocqetState }) {
  const projects = projectsChosen(state).length;
  const sizes = [
    ...(projects > 1 ? [plural(projects, "project", "projects")] : []),
    ...(state.areas.length ? [plural(state.areas.length, "area", "areas")] : []),
    plural(state.features.length, "feature", "features"),
    plural(state.capabilities.length, "capability", "capabilities"),
    ...(state.personas.length ? [plural(state.personas.length, "persona", "personas")] : []),
  ].join(", ");
  return <>{sizes}.</>;
}

/* ——— Breakdowns ——— */

/* A breakdown's columns, the same for projects, areas and personas: a phone keeps the name and readiness. */
function Breakdown({ children }: { children: ReactNode }) {
  return (
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell sx={{ whiteSpace: "nowrap", width: 170 }}>
              <Term id="readiness" hoverOnly>
                Readiness
              </Term>
            </TableCell>
            <TableCell sx={[wideOnlySx, { whiteSpace: "nowrap", width: 170 }]}>
              <Term id="maturity" hoverOnly>
                Maturity
              </Term>
            </TableCell>
            <TableCell sx={[wideOnlySx, { whiteSpace: "nowrap", width: 150 }]}>
              <Term id="exposure" hoverOnly>
                Exposure
              </Term>
            </TableCell>
            <TableCell sx={[wideOnlySx, { whiteSpace: "nowrap", width: 200 }]}>Capabilities</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>{children}</TableBody>
      </Table>
    </TableContainer>
  );
}

/* What a breakdown's row shows: its three figures and its capabilities, as the server works them out. */
type Figures = {
  readiness: Readiness;
  maturity: number | null;
  declared: number | null;
  band: Level | null;
  exposure: Exposure;
  risk: RiskAcross<Gap>;
};

/*
 * One row of a breakdown, opening its page on a click: its name, its
 * readiness, its maturity's ring and band, its exposure, and its
 * capabilities as a bar split by level, with how many there are.
 */
function BreakdownRow({
  href,
  mark,
  of,
  figures,
  failed,
  from,
}: {
  href: string;
  mark?: ReactNode;
  /* What the row is, the tag its figures' popovers open with. */
  of: FigureOf;
  figures: Figures | null;
  /* What to show in place of its figures when they couldn't be read. */
  failed?: ReactNode;
  /* Which capabilities its readiness counts, as ReadinessDetails says. */
  from?: string;
}) {
  const pending = <Skeleton variant="text" width={80} />;
  const levels = figures?.readiness.levels ?? [];
  return (
    <TableRow {...rowLink(href)} sx={clickableSx}>
      <TableCell>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, minWidth: 0 }}>
          {mark}
          <Box component="a" href={href} sx={[ellipsisSx, { fontWeight: 600 }]}>
            {of.name}
          </Box>
        </Box>
      </TableCell>
      {!figures && failed ? (
        <TableCell colSpan={4}>{failed}</TableCell>
      ) : (
        <>
          <TableCell>{figures ? <ReadinessMark readiness={figures.readiness} of={of} from={from} inButton /> : pending}</TableCell>
          <TableCell sx={wideOnlySx}>
            {!figures ? (
              pending
            ) : figures.maturity !== null && figures.band ? (
              <MaturityRing progress={figures.maturity} declared={figures.declared} of={of} from={from} readiness={figures.readiness} size={22} named />
            ) : (
              <Box component="span" sx={faintSx}>
                None yet
              </Box>
            )}
          </TableCell>
          <TableCell sx={wideOnlySx}>
            {!figures ? (
              pending
            ) : isExposed(figures.exposure, figures.risk, figures.readiness.decisions) ? (
              <ExposureMark
                exposure={figures.exposure}
                risk={figures.risk}
                decisions={figures.readiness.decisions}
                of={of}
                readiness={figures.readiness}
                named
                inButton
              />
            ) : (
              <Box component="span" sx={faintSx}>
                None
              </Box>
            )}
          </TableCell>
          <TableCell sx={wideOnlySx}>
            {!figures ? (
              pending
            ) : levels.length ? (
              <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 1.25, "& > .stability-spread-mark": { flex: 1 } }}>
                <StabilitySpread levels={levels} of={of.name} wide inButton />
                <Box component="span" sx={[numSx, { fontSize: 12.5, fontVariantNumeric: "tabular-nums", color: "text.secondary" }]}>
                  {levels.length}
                </Box>
              </Box>
            ) : (
              <Box component="span" sx={faintSx}>
                None
              </Box>
            )}
          </TableCell>
        </>
      )}
    </TableRow>
  );
}

/* A project's row: its figures are read from the server, as of its capabilities alone. */
function ProjectRow({ state, project }: { state: DocqetState; project: Project }) {
  const read = useStatusFor(state, `project:${project.id}`);
  const s = read.data;
  return (
    <BreakdownRow
      href={sectionHref("overview", { project: project.id })}
      of={{ kind: "project", name: project.name, id: project.id }}
      figures={s ? { readiness: s.readiness, maturity: s.maturity, declared: s.declared, band: s.band, exposure: s.exposure, risk: s.readiness.gaps } : null}
      failed={read.error ? <ReadError what="its figures" onRetry={read.retry} error={read.error} inline /> : null}
    />
  );
}

/* Each area's row, least ready first. */
function AreaRows({ state }: { state: DocqetState }) {
  const areas = [...state.areas].sort(byReadiness((a: Area) => a.readiness));
  return (
    <Breakdown>
      {areas.map((a) => (
        <BreakdownRow
          key={a.id}
          href={docHref("area", a.id)}
          of={{ kind: "area", name: a.name, id: a.id }}
          from="in its features"
          figures={{ readiness: a.readiness, maturity: a.maturity, declared: a.declared, band: a.band, exposure: a.exposure, risk: a.readiness.gaps }}
        />
      ))}
    </Breakdown>
  );
}

/* Each persona's row, least ready first, those with nothing started last. */
function PersonaRows({ state }: { state: DocqetState }) {
  const personas = useMemo(
    () => [...state.personas].sort((a, b) => (readyShare(a.readiness) ?? Infinity) - (readyShare(b.readiness) ?? Infinity) || a.name.localeCompare(b.name)),
    [state],
  );
  return (
    <Breakdown>
      {personas.map((p) => (
        <BreakdownRow
          key={p.id}
          href={docHref("persona", p.id)}
          mark={<PersonaAvatar persona={p} size={26} />}
          of={{ kind: "persona", name: p.name, id: p.id }}
          from={`${p.name} uses`}
          figures={{ readiness: p.readiness, maturity: p.maturity, declared: p.declared, band: p.band, exposure: p.exposure, risk: p.readiness.gaps }}
        />
      ))}
    </Breakdown>
  );
}

/* ——— Exposure ——— */

/*
 * What's open across the product: its gaps and open decisions, each spread
 * across the verdicts, how many leave an expected outcome unmet, then the riskiest of them,
 * gaps and decisions together.
 */
function ExposureSummary({ state }: { state: DocqetState }) {
  const rows = useMemo(
    () =>
      [
        ...gapRows(state, state.gaps).map((row) => ({ row, what: "gap" as const })),
        ...decisionRows(state, state.decisions).map((row) => ({ row, what: "decision" as const })),
      ].sort((a, b) => b.row.score - a.row.score),
    [state],
  );
  const decisions = state.status.readiness.decisions;
  const unrated = decisions.unrated;
  const technical = state.gaps.filter((g) => g.kind === "technical").length;
  const unmet = rows.filter((r) => r.row.unmet).length;
  const riskiest = rows.filter((r) => r.row.risk).slice(0, 5);
  return (
    <>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 1.5, mb: 2.5 }}>
        <Stat
          label={
            <LeftLabel kind="product-gap" term="gap" hoverOnly>
              Gaps
            </LeftLabel>
          }
          href={sectionHref("gaps")}
          value={state.gaps.length}
          note={
            state.gaps.length ? (
              <>
                {`${state.gaps.length - technical} product, ${technical} technical`}
                <VerdictSpread risk={state.status.risk} />
              </>
            ) : (
              "None written down"
            )
          }
        />
        <Stat
          label={<LeftLabel kind="decision" hoverOnly />}
          href={sectionHref("decisions")}
          value={state.decisions.length}
          note={
            state.decisions.length ? (
              <>
                {`${ratedDecisions(decisions)} rated, ${unrated} not`}
                <VerdictSpread risk={decisions} unrated={unrated} />
              </>
            ) : (
              "None open"
            )
          }
        />
        <Stat
          label={
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
              <KindIcon kind="outcome" size={15} />
              <Term id="outcome" hoverOnly>
                Leaving an outcome unmet
              </Term>
            </Box>
          }
          href={sectionHref("gaps", { unmet: "unmet" })}
          tone={unmet ? "warn" : "ok"}
          value={unmet}
          note="Gaps and decisions leaving unmet an outcome a capability's level expects"
        />
      </Box>
      <Box component="h3" sx={{ m: 0, mb: 0.5, fontSize: 14, fontWeight: 650 }}>
        Riskiest
      </Box>
      {riskiest.length ? (
        <ul>
          {riskiest.map(({ row, what }) => (
            <RiskRowItem key={`${what}:${row.key}`} state={state} row={row} what={what} />
          ))}
        </ul>
      ) : (
        <Empty>No rated gaps or decisions.</Empty>
      )}
    </>
  );
}

/* What a gap or decision is on, each kind with its icon: the doc's name when it's one, or else how many of each kind, "30 capabilities". */
function OnSummary({ state, refs }: { state: DocqetState; refs: string[] }) {
  const counts = new Map<DocKind, number>();
  for (const ref of refs) {
    const type = ref.split(":")[0] as DocKind;
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  const one = refs.length === 1 ? refs[0].split(":") : null;
  return (
    <Box
      component="span"
      sx={{ display: "inline-flex", alignItems: "center", justifyContent: { xs: "flex-start", sm: "flex-end" }, gap: 1.25, minWidth: 0, maxWidth: "100%" }}
    >
      {[...counts].map(([type, n]) => (
        <Box component="span" key={type} sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
          <KindIcon kind={type} size={14} />
          <Box component="span" sx={ellipsisSx}>
            {one ? (docOf(state, one[0], one[1])?.name ?? one[1]) : plural(n, type, type === "capability" ? "capabilities" : `${type}s`)}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/*
 * One of the riskiest: its risk, opening how it's worked out, its kind's
 * mark and what it says, linking to its page, with its kind under it, and
 * what it's on, each kind with its icon, counted.
 * On a phone the three stack rather than squeeze.
 */
function RiskRowItem({ state, row, what }: { state: DocqetState; row: RiskRow; what: "gap" | "decision" }) {
  return (
    <Box
      component="li"
      {...rowLink(row.href)}
      sx={[
        clickableSx,
        {
          py: 1.25,
          fontSize: 13.5,
          borderBottom: 1,
          borderColor: "divider",
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "130px minmax(0, 1fr) minmax(0, 200px)" },
          alignItems: "center",
          gap: { xs: 0.75, sm: 2 },
        },
      ]}
    >
      <Box component="span" sx={{ display: "inline-flex" }}>
        <RiskLead row={row} />
      </Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 1, rowGap: "3px", alignItems: "center", minWidth: 0 }}>
        <LeftMark kind={what === "decision" ? "decision" : gapKind(row)} size={16} />
        <Box
          component="a"
          href={row.href}
          sx={{
            display: "-webkit-box",
            overflow: "hidden",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 2,
            lineHeight: 1.45,
            color: "inherit",
            textDecoration: "none",
            "&:hover": { color: "primary.main" },
          }}
        >
          <InlineMarkdown text={row.name} />
        </Box>
        <Box component="span" sx={{ gridColumn: 2, display: "inline-flex", gap: 1, fontSize: 12, color: "text.secondary" }}>
          <span>{`${row.kind === "technical" ? "Technical" : "Product"} ${what === "decision" ? "decision" : "gap"}`}</span>
          {row.project ? <span>{row.project}</span> : null}
          {row.unmet ? <UnmetTag /> : null}
        </Box>
      </Box>
      <Box
        component="span"
        sx={{ display: "flex", justifyContent: { xs: "flex-start", sm: "flex-end" }, minWidth: 0, fontSize: 12.5, color: "text.secondary" }}
      >
        {row.subjects.length ? <OnSummary state={state} refs={row.subjects} /> : null}
      </Box>
    </Box>
  );
}
