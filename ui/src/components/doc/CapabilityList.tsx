import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { ExposureMark } from "../risk/RiskScore";
import { ReadinessMark } from "../Readiness";
import { STABILITY, STABILITY_LEVEL_IDS } from "../stability/stability";
import { Term } from "../term/Term";
import { STEPS_TAB } from "../steps/Steps";
import { DocLink, LevelMark, PersonaFaces, byName, whereSx } from "../indexParts";
import { Listing, type ListColumn, type ListFilter, type ListGroup, type ListOrder } from "../list/Listing";
import { StepsCell, byReadiness } from "../list/cells";
import { docHref } from "../../routes";
import { heldFilter, heldOrder } from "./held";
import { areaName, find, isExposed, RISK_BANDS, type Capability, type CapabilityLevel, type DocqetState, type Feature, type RuleStanding } from "../../state";

/*
 * Capabilities as a table, the same wherever they're listed: on the
 * Features page and on every doc page's tab that lists them. Each row is a
 * capability's name, its level, its exposure, its steps, and who uses it,
 * which a phone leaves out. Where each is isn't beside its name, which
 * would push the table wider than the page: grouping by feature says it. What differs from page to page is how they can be ordered: on the
 * Features page as the tree of areas and features, on a tab least ready
 * first, or grouped under the feature each is in, except on a feature's own
 * page, where they're all in it.
 */

/* Where a capability is: its feature, in its area, if any. */
export function whereIs(state: DocqetState, c: Capability): string {
  const feature = c.feature ? find(state.features, c.feature) : undefined;
  if (!feature) return "Not in a feature";
  return feature.area ? `${feature.name} · ${areaName(state, feature.area)}` : feature.name;
}

/* What a search of capabilities matches: the name, ID, description and where each is. */
export const capabilityText = (state: DocqetState) => (c: Capability) => `${c.name} ${c.id} ${c.description} ${whereIs(state, c)}`;

/*
 * The columns: a capability's name; any `extra` columns, such as how it
 * holds to the rule whose page it's on; its level; its exposure; its steps,
 * what would make it more ready; and the personas who use it.
 */
export function capabilityColumns(state: DocqetState, { extra = [] }: { extra?: ListColumn<Capability>[] } = {}): ListColumn<Capability>[] {
  return [
    { id: "name", head: "Name", cell: (c) => <DocLink kind="capability" id={c.id} name={c.name} /> },
    ...extra,
    { id: "stability", head: "Stability", term: "stability", width: 110, cell: (c) => <LevelMark name={c.name} level={c.stability} /> },
    {
      id: "exposure",
      head: "Exposure",
      term: "exposure",
      width: 90,
      cell: (c) => (
        <ExposureMark
          exposure={c.exposure}
          risk={c.risk}
          decisions={c.readiness.decisions}
          of={{ kind: "capability", name: c.name, id: c.id }}
          readiness={c.readiness}
        />
      ),
    },
    {
      id: "steps",
      head: <Term id="step">Steps</Term>,
      width: 230,
      cell: (c) => <StepsCell readiness={c.readiness} href={docHref("capability", c.id, STEPS_TAB)} />,
    },
    {
      id: "usedBy",
      head: "Used by",
      term: "uses",
      wide: true,
      width: 130,
      cell: (c) => <PersonaFaces personas={c.usedBy.flatMap((id) => find(state.personas, id) ?? [])} />,
    },
  ];
}

/* Filtering by level, drafts first. */
export const stabilityFilter: ListFilter<Capability> = {
  id: "stability",
  label: "Stability",
  values: ["draft", ...STABILITY_LEVEL_IDS],
  name: (v) => (v === "draft" ? "Draft" : STABILITY[v as keyof typeof STABILITY].name),
  of: (c) => c.stability ?? "draft",
};

/* Filtering by the feature each is in, offering only those some row is in, by name, then none. */
function featureFilter(state: DocqetState, rows: Capability[]): ListFilter<Capability> {
  const features = state.features.filter((f) => rows.some((c) => c.feature === f.id)).sort(byName);
  return {
    id: "feature",
    label: "Feature",
    values: [...features.map((f) => f.id), "none"],
    optional: ["none"],
    name: (v) => (v === "none" ? "In no feature" : (find(state.features, v)?.name ?? v)),
    of: (c) => (c.feature && find(state.features, c.feature) ? c.feature : "none"),
  };
}

/* Under each level, least stable first. */
export const stabilityOrder: ListOrder<Capability, ListGroup<Capability>> = {
  id: "stability",
  name: "Stability",
  note: "Under each level, least stable first.",
  groups: (rows) =>
    ([null, ...STABILITY_LEVEL_IDS] as CapabilityLevel[]).flatMap((level) => {
      const these = rows.filter((c) => c.stability === level).sort(byName);
      return these.length ? [{ key: level ?? "draft", head: level ? STABILITY[level].name : "Draft", rows: these }] : [];
    }),
};

/* Under each band of exposure, most exposed first; then those exposed to nothing, then drafts. */
export const exposureOrder: ListOrder<Capability, ListGroup<Capability>> = {
  id: "exposure",
  name: "Exposure",
  note: "Under each band of exposure, most exposed first; then those exposed to nothing, then drafts, which aren't exposed to anything.",
  groups: (rows) => {
    const exposed = (c: Capability) => isExposed(c.exposure, c.risk, c.readiness.decisions);
    const groups = [
      ...[...RISK_BANDS].reverse().map((band) => ({
        key: band.id,
        head: band.name,
        rows: rows.filter((c) => exposed(c) && c.exposure.band?.id === band.id).sort((a, b) => (b.exposure.score ?? 0) - (a.exposure.score ?? 0)),
      })),
      { key: "none", head: "Not exposed", rows: rows.filter((c) => !exposed(c) && c.stability).sort(byName) },
      { key: "draft", head: "Draft", rows: rows.filter((c) => !c.stability).sort(byName) },
    ];
    return groups.filter((g) => g.rows.length);
  },
};

const leastReadyOrder: ListOrder<Capability, ListGroup<Capability>> = {
  id: "readiness",
  name: "Least ready",
  note: "Least ready first: those not started, then the lowest readiness.",
  sort: byReadiness((c: Capability) => c.readiness),
};

/*
 * A feature its capabilities are listed under: `note` says more under its
 * name, such as how it solves the problem whose page it's on. With `whole`,
 * its rows are all of its capabilities, so its band shows its readiness;
 * otherwise they're only some of them, and it shows just how many.
 */
export type FeatureBand = { feature: Feature; note?: ReactNode; whole?: boolean };

/* A feature's band, its rows least ready first. */
function featureGroup({ feature, note, whole }: FeatureBand, rows: Capability[]): ListGroup<Capability> {
  return {
    key: `feature:${feature.id}`,
    head: (
      <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
        <DocLink kind="feature" id={feature.id} name={feature.name} />
        {note ? (
          <Box component="span" sx={{ ...whereSx, fontWeight: 400 }}>
            {note}
          </Box>
        ) : null}
      </Box>
    ),
    figure:
      whole && feature.readiness.percent !== null ? (
        <ReadinessMark readiness={feature.readiness} of={{ kind: "feature", name: feature.name, id: feature.id }} from="in it" />
      ) : undefined,
    rows: rows.filter((c) => c.feature === feature.id).sort(byReadiness((c: Capability) => c.readiness)),
    empty: "None of its capabilities are showing.",
    here: `feature:${feature.id}`,
    href: docHref("feature", feature.id),
  };
}

/* Under each feature, the bands given, or those the rows are in, by name; then any in no feature. */
function featureOrder(state: DocqetState, bands?: FeatureBand[]): ListOrder<Capability, ListGroup<Capability>> {
  return {
    id: "feature",
    name: "Feature",
    note: bands ? "Under each feature, least ready first." : "Under the feature each is in, by name, least ready first.",
    groups: (rows) => {
      const shown =
        bands ??
        state.features
          .filter((f) => rows.some((c) => c.feature === f.id))
          .sort(byName)
          .map((feature): FeatureBand => ({ feature }));
      const placed = new Set(shown.map((b) => b.feature.id));
      const loose = rows.filter((c) => !c.feature || !placed.has(c.feature)).sort(byReadiness((c: Capability) => c.readiness));
      return [
        ...shown.map((b) => featureGroup(b, rows)),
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
  };
}

/*
 * Capabilities on a doc page's tab, as on the Features page: to search,
 * filter by level and feature, and order least ready first, under each
 * feature, under each level, or under each band of exposure. With
 * `features`, the bands that order shows, with the first order theirs, such
 * as the features solving the problem whose page it's on. `inFeature`
 * leaves out filtering and ordering by feature, for a feature's own page.
 * `held`, how each holds to the rule whose page it's on, filters and groups
 * by that first. The tab's section says what they are, so the list
 * has no title of its own. `name` keeps its params in the address apart
 * from another list's on the same tab.
 */
export function CapabilityList({
  state,
  capabilities,
  features,
  inFeature = false,
  extra,
  held,
  empty = "None showing yet.",
  name,
}: {
  state: DocqetState;
  capabilities: Capability[];
  features?: FeatureBand[];
  inFeature?: boolean;
  extra?: ListColumn<Capability>[];
  held?: (c: Capability) => RuleStanding | undefined;
  empty?: ReactNode;
  name?: string;
}) {
  const byFeature = featureOrder(state, features);
  const standard = inFeature
    ? [leastReadyOrder, stabilityOrder, exposureOrder]
    : features
      ? [byFeature, leastReadyOrder, stabilityOrder, exposureOrder]
      : [leastReadyOrder, byFeature, stabilityOrder, exposureOrder];
  const orders = held ? [heldOrder(held, byName), ...standard] : standard;
  return (
    <Listing
      rows={capabilities}
      rowKey={(c) => c.id}
      href={(c) => docHref("capability", c.id)}
      of={{ one: "capability", many: "capabilities" }}
      title={null}
      search={capabilityText(state)}
      filters={[...(held ? [heldFilter(held)] : []), stabilityFilter, ...(inFeature ? [] : [featureFilter(state, capabilities)])]}
      orders={orders}
      columns={capabilityColumns(state, { extra })}
      empty={empty}
      name={name}
    />
  );
}
