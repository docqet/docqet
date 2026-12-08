import { type ReactNode } from "react";
import { KindIcon } from "../indexParts";
import { plainTitle } from "../left/LeftDoc";
import { Crumb, KIND_NAMES, TrailSep } from "./DocPage";
import { areaOfFeature, find, type DocqetState } from "../../state";
import { SECTION_OF_DOC, docHref, sectionHref, type DocKind, type Route, type Section } from "../../routes";

/* A doc: its kind and ID. */
type Step = { doc: DocKind; id: string };

/* What a section is called at the start of a trail, as the side nav names it. */
const SECTION_LABELS: Partial<Record<Section, string>> = {
  features: "Features",
  personas: "Personas",
  problems: "Problems",
  constraints: "Constraints",
  initiatives: "Initiatives",
  rules: "Rules",
  language: "Language",
  mechanisms: "Mechanisms",
  components: "Components",
  gaps: "Gaps",
  decisions: "Decisions",
  tradeoffs: "Tradeoffs",
  rubric: "Stability rubric",
};

/* Each kind's icon in a trail. */
const ICONS: Record<DocKind, ReactNode> = {
  area: KIND_NAMES.area.icon,
  feature: KIND_NAMES.feature.icon,
  capability: KIND_NAMES.capability.icon,
  concept: KIND_NAMES.concept.icon,
  persona: KIND_NAMES.persona.icon,
  problem: KIND_NAMES.problem.icon,
  constraint: KIND_NAMES.constraint.icon,
  initiative: KIND_NAMES.initiative.icon,
  mechanism: KIND_NAMES.mechanism.icon,
  component: KIND_NAMES.component.icon,
  rule: <KindIcon kind="rule" />,
  gap: <KindIcon kind="gap" />,
  decision: <KindIcon kind="decision" />,
  tradeoff: <KindIcon kind="tradeoff" />,
  quality: <KindIcon kind="quality" />,
  outcome: <KindIcon kind="outcome" />,
};

/* A doc's name, from what's showing, or its ID when it isn't showing. */
function nameOf(state: DocqetState, { doc, id }: Step): string {
  const lists: Record<DocKind, { id: string; name: string }[]> = {
    area: state.areas,
    feature: state.features,
    capability: state.capabilities,
    concept: state.concepts,
    persona: state.personas,
    problem: state.problems,
    constraint: state.constraints,
    initiative: state.initiatives,
    mechanism: state.mechanisms,
    component: state.components,
    rule: state.rules,
    gap: state.gaps,
    decision: state.decisions,
    tradeoff: state.tradeoffs,
    quality: state.qualities,
    outcome: state.outcomes,
  };
  const name = find(lists[doc], id)?.name ?? id;
  return doc === "gap" || doc === "decision" || doc === "tradeoff" ? plainTitle(name) : name;
}

/*
 * The top of a doc page's trail: where it sits, the same however the reader
 * got here. First the section it's under, then, for a doc that sits in
 * something, what that is: a capability's area and feature, a feature's
 * area, a component's bigger components, an outcome's quality, under the
 * stability rubric. A gap, decision, tradeoff, rule or
 * concept can be on or used by several docs, so it sits in its section
 * alone, and what it's on is in the rail.
 */
export function Trail({ state, route }: { state: DocqetState; route: Route }) {
  if (route.kind !== "doc") return null;
  const section = SECTION_OF_DOC[route.doc];
  return (
    <>
      <Crumb href={sectionHref(section)}>{SECTION_LABELS[section]}</Crumb>
      <Home state={state} step={{ doc: route.doc, id: route.id }} />
    </>
  );
}

/* A doc where it sits, with the separator before it, as a link to its page. */
function Sits({ step, state }: { step: Step; state: DocqetState }) {
  return (
    <>
      <TrailSep />
      <Crumb href={docHref(step.doc, step.id)} icon={ICONS[step.doc]}>
        {nameOf(state, step)}
      </Crumb>
    </>
  );
}

/* What a doc sits in, outermost first: a capability's area and feature, a feature's area, a component's bigger components, an outcome's quality. */
function Home({ state, step }: { state: DocqetState; step: Step }) {
  if (step.doc === "outcome") {
    const outcome = find(state.outcomes, step.id);
    return outcome ? <Sits state={state} step={{ doc: "quality", id: outcome.quality.id }} /> : null;
  }
  if (step.doc === "capability") {
    const capability = find(state.capabilities, step.id);
    if (!capability) return null;
    const feature = capability.feature ? find(state.features, capability.feature) : undefined;
    const area = areaOfFeature(state, feature);
    return (
      <>
        {area ? <Sits state={state} step={{ doc: "area", id: area.id }} /> : null}
        {feature ? (
          <Sits state={state} step={{ doc: "feature", id: feature.id }} />
        ) : (
          <>
            <TrailSep />
            <span>Not in a feature</span>
          </>
        )}
      </>
    );
  }
  if (step.doc === "feature") {
    const feature = find(state.features, step.id);
    if (!feature) return null;
    return feature.area ? (
      <Sits state={state} step={{ doc: "area", id: feature.area }} />
    ) : (
      <>
        <TrailSep />
        <span>In no area</span>
      </>
    );
  }
  if (step.doc === "component") {
    /* The bigger components it's within. A loop in what's within what stops where it would come round again. */
    const chain: string[] = [];
    const seen = new Set([step.id]);
    for (let id = find(state.components, step.id)?.within; id && !seen.has(id); id = find(state.components, id)?.within) {
      seen.add(id);
      chain.unshift(id);
    }
    return (
      <>
        {chain.map((id) => (
          <Sits key={id} state={state} step={{ doc: "component", id }} />
        ))}
      </>
    );
  }
  return null;
}
