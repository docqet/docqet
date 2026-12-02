// docqet:implements capability:view-problems-at-a-glance
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import { MaturityRing } from "../../components/maturity/MaturityRing";
import { ExposureMark } from "../../components/risk/RiskScore";
import { STABILITY, STABILITY_LEVEL_IDS } from "../../components/stability/stability";
import { Term } from "../../components/term/Term";
import { DragFigure } from "../../components/doc/Standing";
import { docHref, sectionHref, type Route } from "../../routes";
import {
  areaName,
  find,
  isExposed,
  RISK_BANDS,
  type Area,
  type Capability,
  type CapabilityLevel,
  type DocqetState,
  type Feature,
  type Readiness,
} from "../../state";
import { StepsFigure, STEPS_TAB, bestStep } from "../../components/steps/Steps";
import { DocLink, LevelMark, PersonaFaces, byName, ellipsisSx, whereSx } from "../../components/indexParts";
import { InitiativeTags, initiativesOf } from "../../components/Initiatives";
import { Listing, type ListColumn, type ListGroup, type ListOrder } from "../../components/list/Listing";
import { CountStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";

/*
 * Every area, feature and capability, and how far along each is: a table,
 * read to compare them. By default a tree, each area's band, its features'
 * bands under it, by name, and their capabilities, by name, each with its
 * level, the risk it's exposed to, its steps and who it serves; then the
 * features in no area, and the capabilities in no feature. An area's or
 * feature's band shows its maturity, exposure and steps under the same
 * columns, as the map does; what either is worked out from is in its
 * popover. Ordered by stability instead, every capability under its level,
 * least stable first; by exposure, under the band of its exposure, most
 * exposed first. Above it, cards for how the capabilities spread across the
 * levels, what drags readiness most, and the drafts.
 */
export default function FeaturesPage({ state }: { state: DocqetState; route: Route }) {
  const levels: CapabilityLevel[] = [null, ...STABILITY_LEVEL_IDS];
  const drafts = state.capabilities.filter((c) => !c.stability).length;
  return (
    <ListPage
      title="Features"
      lede="What can it do? Every area, its features and their capabilities, with how far along each is."
      cards={[
        <SpreadStat
          key="spread"
          label="Capabilities"
          term="capability"
          value={state.capabilities.length}
          parts={levels.map((level) => ({
            key: level ?? "draft",
            name: level ? STABILITY[level].name : "draft",
            n: state.capabilities.filter((c) => c.stability === level).length,
            color: level ? (t: Theme) => t.vars.palette.stability[level] : "text.disabled",
            href: listHref(undefined, { stability: level ?? "draft" }),
          }))}
          none="No capabilities written down yet"
        />,
        <DragFigure key="first" readiness={state.status.readiness} exposure={state.status.exposure} whyHref={sectionHref("overview")} />,
        <CountStat
          key="count"
          label="Drafts"
          term="stability"
          n={drafts}
          note={drafts === 1 ? "Capability asked for and not started" : "Capabilities asked for and not started"}
          none="Every capability is started"
          href={listHref(undefined, { stability: "draft" })}
        />,
      ]}
    >
      <Listing
        rows={state.capabilities}
        rowKey={(c) => c.id}
        href={(c) => docHref("capability", c.id)}
        of={{ one: "capability", many: "capabilities" }}
        title="Areas, features and capabilities"
        search={(c) => `${c.name} ${c.id} ${c.description} ${whereIs(state, c)}`}
        filters={[
          {
            id: "stability",
            label: "Stability",
            values: ["draft", ...STABILITY_LEVEL_IDS],
            name: (v) => (v === "draft" ? "Draft" : STABILITY[v as keyof typeof STABILITY].name),
            of: (c: Capability) => c.stability ?? "draft",
          },
        ]}
        orders={orders(state)}
        columns={columns(state)}
        empty="No areas, features or capabilities are written down yet."
      />
    </ListPage>
  );
}

/* Where a capability is: its feature, in its area, if any. */
function whereIs(state: DocqetState, c: Capability): string {
  const feature = c.feature ? find(state.features, c.feature) : undefined;
  if (!feature) return "Not in a feature";
  return feature.area ? `${feature.name} · ${areaName(state, feature.area)}` : feature.name;
}

/* Steps in a row: the most one would add, linking to the tab that lists them. */
function StepsLink({ readiness, href }: { readiness: Readiness; href: string }) {
  if (!bestStep(readiness)) return <StepsFigure readiness={readiness} />;
  return (
    <Box component="a" href={href} sx={{ textDecoration: "none", "&&": { color: "inherit", fontWeight: "inherit", "&:hover": { color: "primary.main" } } }}>
      <StepsFigure readiness={readiness} />
    </Box>
  );
}

/*
 * The columns: a capability's name, with where it is when its group doesn't
 * say; its level; its exposure; its steps, what would make it more ready;
 * and the personas it serves, which a phone leaves out.
 */
function columns(state: DocqetState): ListColumn<Capability>[] {
  return [
    {
      id: "name",
      head: "Name",
      cell: (c, at) => (
        <Box component="span" sx={{ display: "flex", alignItems: "baseline", gap: 1.25, minWidth: 0, overflow: "hidden" }}>
          <DocLink kind="capability" id={c.id} name={c.name} sx={{ alignSelf: "center" }} />
          <InitiativeTags state={state} ids={c.initiatives} />
          {at.here ? null : (
            <Box component="span" sx={{ ...whereSx, ...ellipsisSx }}>
              {whereIs(state, c)}
            </Box>
          )}
        </Box>
      ),
    },
    { id: "stability", head: "Stability", term: "stability", width: 110, cell: (c) => <LevelMark name={c.name} level={c.stability} /> },
    {
      id: "exposure",
      head: "Exposure",
      term: "exposure",
      width: 90,
      cell: (c) => <ExposureMark exposure={c.exposure} risk={c.risk} decisions={c.readiness.decisions} of={c.name} />,
    },
    {
      id: "steps",
      head: <Term id="step">Steps</Term>,
      width: 230,
      cell: (c) => <StepsLink readiness={c.readiness} href={docHref("capability", c.id, STEPS_TAB)} />,
    },
    {
      id: "serves",
      head: "Serves",
      wide: true,
      width: 130,
      cell: (c) => <PersonaFaces personas={c.personas.flatMap((id) => find(state.personas, id) ?? [])} />,
    },
  ];
}

/* An area's or feature's own cells in its band: its maturity, exposure and steps under the capabilities' Stability, Exposure and Steps. */
function bandCells(doc: Area | Feature, kind: "area" | "feature", maturityCount: number, spread: CapabilityLevel[]) {
  return {
    stability:
      doc.maturity === null ? null : (
        <MaturityRing progress={doc.maturity} subject={kind} count={maturityCount} label={`${doc.name} maturity`} size={22} spread={spread} />
      ),
    exposure: <ExposureMark exposure={doc.exposure} risk={doc.readiness.gaps} decisions={doc.readiness.decisions} of={doc.name} />,
    steps: <StepsLink readiness={doc.readiness} href={docHref(kind, doc.id, STEPS_TAB)} />,
  };
}

/* A feature's band, with its capabilities, by name. */
function featureGroup(state: DocqetState, feature: Feature, rows: Capability[]): ListGroup<Capability> {
  const capabilities = feature.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const levels = capabilities.map((c) => c.stability);
  return {
    key: `feature:${feature.id}`,
    head: (
      <>
        <DocLink kind="feature" id={feature.id} name={feature.name} />
        <InitiativeTags state={state} ids={initiativesOf(state, capabilities)} />
      </>
    ),
    cells: bandCells(feature, "feature", levels.filter(Boolean).length, levels),
    rows: rows.filter((c) => c.feature === feature.id).sort(byName),
    empty: "No capabilities yet.",
    here: `feature:${feature.id}`,
    href: docHref("feature", feature.id),
  };
}

/*
 * How the rows can be ordered: as the tree, the usual way; under each
 * stability level, least stable first; or under each band of exposure, most
 * exposed first, then those exposed to nothing, then drafts.
 */
function orders(state: DocqetState): ListOrder<Capability, ListGroup<Capability>>[] {
  return [
    {
      id: "area",
      name: "Area",
      note: "Each area, its features and their capabilities, by name; then features in no area, and capabilities in no feature.",
      groups: (rows) => {
        const unplaced = state.features.filter((f) => !f.area || !find(state.areas, f.area));
        const loose = rows.filter((c) => !c.feature || !find(state.features, c.feature)).sort(byName);
        const areas: ListGroup<Capability>[] = state.areas.map((a) => {
          const features = a.features.flatMap((id) => find(state.features, id) ?? []);
          return {
            key: `area:${a.id}`,
            head: <DocLink kind="area" id={a.id} name={a.name} sx={{ fontWeight: 700 }} />,
            cells: bandCells(
              a,
              "area",
              features.filter((f) => f.maturity !== null).length,
              features.map((f) => f.band),
            ),
            rows: [],
            groups: features.map((f) => featureGroup(state, f, rows)),
            empty: "No feature names it yet.",
            href: docHref("area", a.id),
          };
        });
        return [
          ...areas,
          ...(unplaced.length ? [{ key: "no-area", head: "No area", rows: [], groups: unplaced.map((f) => featureGroup(state, f, rows)) }] : []),
          ...(loose.length
            ? [
                {
                  key: "no-feature",
                  head: (
                    <>
                      In no <Term id="feature">feature</Term>
                    </>
                  ),
                  rows: loose,
                  here: "no-feature",
                },
              ]
            : []),
        ];
      },
    },
    {
      id: "stability",
      name: "Stability",
      note: "Under each level, least stable first. A capability at different levels in different projects is under the lowest.",
      groups: (rows) =>
        ([null, ...STABILITY_LEVEL_IDS] as CapabilityLevel[]).flatMap((level) => {
          const these = rows.filter((c) => c.stability === level).sort(byName);
          return these.length ? [{ key: level ?? "draft", head: level ? STABILITY[level].name : "Draft", rows: these }] : [];
        }),
    },
    {
      id: "exposure",
      name: "Exposure",
      note: "Under each band of exposure, most exposed first; then those exposed to nothing, then drafts, which aren't exposed to anything.",
      groups: (rows) => {
        const exposed = (c: Capability) => isExposed(c.exposure, c.risk, c.readiness.decisions);
        const groups = [
          ...[...RISK_BANDS].reverse().map((band) => ({
            key: band.id,
            head: band.name,
            rows: rows.filter((c) => exposed(c) && c.exposure.band?.id === band.id).sort((a, b) => (b.exposure.percent ?? 0) - (a.exposure.percent ?? 0)),
          })),
          { key: "none", head: "Not exposed", rows: rows.filter((c) => !exposed(c) && c.stability).sort(byName) },
          { key: "draft", head: "Draft", rows: rows.filter((c) => !c.stability).sort(byName) },
        ];
        return groups.filter((g) => g.rows.length);
      },
    },
  ];
}
