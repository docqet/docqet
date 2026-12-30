// docqet:implements capability:view-problems-at-a-glance
// docqet:implements capability:see-what-is-for-no-problem
import type { Theme } from "@mui/material/styles";
import { MaturityRing } from "../../components/maturity/MaturityRing";
import { ExposureMark } from "../../components/risk/RiskScore";
import { STABILITY, STABILITY_LEVEL_IDS } from "../../components/stability/stability";
import { Term } from "../../components/term/Term";
import { BiggestRiskFigure } from "../../components/doc/Standing";
import { FOR_NO_PROBLEM, forNoProblem, problemFilter } from "../../components/doc/ForNoProblem";
import { capabilityColumns, capabilityText, exposureOrder, stabilityFilter, stabilityOrder } from "../../components/doc/CapabilityList";
import { docHref, sectionHref, type Route } from "../../routes";
import { find, type Area, type Capability, type CapabilityLevel, type DocqetState, type Feature } from "../../state";
import { STEPS_TAB } from "../../components/steps/Steps";
import { DocLink, byName } from "../../components/indexParts";
import { Listing, type ListGroup, type ListOrder } from "../../components/list/Listing";
import { CountStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { StepsCell } from "../../components/list/cells";

/*
 * Every area, feature and capability, and how far along each is: a table,
 * read to compare them. By default a tree, each area's band, its features'
 * bands under it, by name, and their capabilities, by name, each with its
 * level, the risk it's exposed to, its steps and who uses it; then the
 * features in no area, and the capabilities in no feature. An area's or
 * feature's band shows its maturity, exposure and steps under the same
 * columns, as the map does; what either is worked out from is in its
 * popover. Ordered by stability instead, every capability under its level,
 * least stable first; by exposure, under the band of its exposure, most
 * exposed first. Above it, cards for how the capabilities spread across the
 * levels, drafts included, the biggest risk to readiness, and those that solve
 * no problem, which may be needed by nobody.
 * docqet:gap gap:cost-of-no-problem-partly-shown
 */
export default function FeaturesPage({ state }: { state: DocqetState; route: Route }) {
  const levels: CapabilityLevel[] = [null, ...STABILITY_LEVEL_IDS];
  const unclaimed = state.capabilities.filter((c) => forNoProblem(state, c)).length;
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
        <BiggestRiskFigure key="first" readiness={state.status.readiness} exposure={state.status.exposure} href={sectionHref("overview")} />,
        <CountStat
          key="count"
          label={FOR_NO_PROBLEM}
          term="problem"
          n={unclaimed}
          note={unclaimed === 1 ? "Capability nothing says anyone needs" : "Capabilities nothing says anyone needs"}
          none="Every capability solves a problem"
          href={listHref(undefined, { problem: "none" })}
        />,
      ]}
    >
      <Listing
        rows={state.capabilities}
        rowKey={(c) => c.id}
        href={(c) => docHref("capability", c.id)}
        of={{ one: "capability", many: "capabilities" }}
        title="Areas, features and capabilities"
        search={capabilityText(state)}
        filters={[stabilityFilter, problemFilter(state)]}
        orders={orders(state)}
        columns={capabilityColumns(state)}
        empty="No areas, features or capabilities are written down yet."
      />
    </ListPage>
  );
}

/* An area's or feature's own cells in its band: its maturity, exposure and steps under the capabilities' Stability, Exposure and Steps. */
function bandCells(doc: Area | Feature, kind: "area" | "feature", maturityCount: number, spread: CapabilityLevel[]) {
  return {
    stability:
      doc.maturity === null ? null : (
        <MaturityRing
          progress={doc.maturity}
          declared={doc.declared}
          of={{ kind, name: doc.name, id: doc.id }}
          count={maturityCount}
          readiness={doc.readiness}
          size={22}
          spread={spread}
        />
      ),
    exposure: (
      <ExposureMark
        exposure={doc.exposure}
        risk={doc.readiness.gaps}
        decisions={doc.readiness.decisions}
        of={{ kind, name: doc.name, id: doc.id }}
        readiness={doc.readiness}
      />
    ),
    steps: <StepsCell readiness={doc.readiness} href={docHref(kind, doc.id, STEPS_TAB)} />,
  };
}

/* A feature's band, with its capabilities, by name. */
function featureGroup(state: DocqetState, feature: Feature, rows: Capability[]): ListGroup<Capability> {
  const capabilities = feature.capabilities.flatMap((id) => find(state.capabilities, id) ?? []);
  const levels = capabilities.map((c) => c.stability);
  return {
    key: `feature:${feature.id}`,
    head: <DocLink kind="feature" id={feature.id} name={feature.name} />,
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
            cells: bandCells(a, "area", a.readiness.started, a.readiness.levels),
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
    stabilityOrder,
    exposureOrder,
  ];
}
