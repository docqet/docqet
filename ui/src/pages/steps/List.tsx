// docqet:implements capability:steps component:steps-page
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import { STEPS_NOTE, StepSections, StepsFigure, WhereChip, bestStep, stepWords, type Where } from "../../components/steps/Steps";
import { ReadinessMark } from "../../components/Readiness";
import { useStatusFor } from "../../model";
import { plural } from "../../components/names";
import { personaNameAndRole } from "../../components/Personas";
import { docHref, sectionHref, withParam, type Route } from "../../routes";
import { PageHeader, Section, Stat, View } from "../../components/shell/layout";
import { find, initiativesShowing, type Doc, type DocqetState, type Persona } from "../../state";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { ReadFallback } from "../../components/ReadFallback";

/*
 * What would make it more ready: its steps, through the lenses, grouped by
 * kind, gaps to close, promotions and decisions to answer, each kind most
 * first. Every gap and decision is on the page of what it's on; tradeoffs
 * are decided, so they're on the Decided page.
 *
 * A doc page's rolled-up step opens here with `for` naming that doc and
 * `in` its part, so the part's steps add what they add to that doc. Nothing
 * here chooses `for`: the lenses say what's showing.
 */
export default function StepsPage({ state }: { state: DocqetState; route: Route }) {
  const search = new URLSearchParams(window.location.search);
  const lens = forOf(state, search.get("for"));
  /* A part of what's being looked at, such as a feature of a persona's: its steps, each adding what it adds to that. */
  const part = partOf(state, search.get("in"));
  /* The readiness, with its steps: everything showing's from the page, a doc's or a part's from the server. */
  const status = useStatusFor(state, lens?.key ?? null, undefined, part ? `${part.kind}:${part.doc.id}` : null);
  const readiness = !lens && !part ? state.status.readiness : (status.data?.readiness ?? null);
  return (
    <View title="Steps" wide>
      <PageHeader
        kind={
          <>
            <TrendingUpRoundedIcon sx={{ fontSize: 16 }} />
            {lens ? (
              <>
                For {lens.kind}&nbsp;<a href={docHref(lens.kind, lens.doc.id, "steps")}>{lens.name}</a>
              </>
            ) : (
              `Across ${state.projects.length === 1 ? state.projects[0].name : plural(state.projects.length, "project", "projects")}`
            )}
          </>
        }
        title="Steps"
        lede={
          <>
            What would make what&rsquo;s showing more ready, and by how much: gaps to close, capabilities to promote and decisions to answer, each kind most
            first. Every open gap and decision is also on the page of what it&rsquo;s on, and what we chose on purpose is under{" "}
            <a href={sectionHref("decided")}>Decided</a>.
          </>
        }
        stats={
          <>
            <Stat
              label="Readiness"
              term="readiness"
              value={
                !readiness ? (
                  <Skeleton width={60} />
                ) : readiness.percent === null ? (
                  "Nothing started"
                ) : (
                  <ReadinessMark readiness={readiness} of="Readiness" inButton />
                )
              }
            />
            <Stat
              label="Steps"
              term="step"
              value={!readiness ? <Skeleton width={40} /> : bestStep(readiness) ? <StepsFigure readiness={readiness} /> : "None now"}
              note={readiness && bestStep(readiness) ? `Most from ${stepWords(bestStep(readiness)!)}` : undefined}
            />
          </>
        }
      />
      {readiness ? (
        <Section
          title={part ? <LookingInto lens={lens} part={part} /> : "Steps"}
          term={part ? undefined : "step"}
          note={
            part
              ? `Its steps one level down, each adding what it adds to ${lens ? lens.name : "everything showing"}, so they read the same as the row you opened.`
              : STEPS_NOTE
          }
        >
          <StepSections state={state} readiness={readiness} forRef={lens?.key ?? null} here={part?.doc} />
        </Section>
      ) : (
        <ReadFallback read={status} what="the steps" skeleton={<Skeleton variant="rounded" height={240} />} />
      )}
    </View>
  );
}

/* The kinds of doc whose page lists steps, and so can open a part of theirs here. */
type LensKind = "area" | "feature" | "capability" | "persona" | "problem" | "constraint" | "initiative";

/* The doc a `for` names, as `<kind>:<id>`, if it's one whose page lists steps and it's showing; otherwise null, for everything showing. */
function forOf(state: DocqetState, ref: string | null): { key: string; kind: LensKind; doc: Doc; name: string } | null {
  const colon = ref?.indexOf(":") ?? -1;
  if (!ref || colon < 0) return null;
  const kind = ref.slice(0, colon) as LensKind;
  const id = ref.slice(colon + 1);
  const docs: Record<LensKind, Doc[]> = {
    area: state.areas,
    feature: state.features,
    capability: state.capabilities,
    persona: state.personas,
    problem: state.problems,
    constraint: state.constraints,
    initiative: initiativesShowing(state),
  };
  const doc = docs[kind] ? find<Doc>(docs[kind], id) : undefined;
  if (!doc) return null;
  return { key: ref, kind, doc, name: kind === "persona" ? personaNameAndRole(doc as Persona).name : doc.name };
}

/* The part an `in` names, an area, feature or capability showing, or null. */
function partOf(state: DocqetState, ref: string | null): Where | null {
  const colon = ref?.indexOf(":") ?? -1;
  if (!ref || colon < 0) return null;
  const kind = ref.slice(0, colon);
  const id = ref.slice(colon + 1);
  const doc =
    kind === "area" ? find(state.areas, id) : kind === "feature" ? find(state.features, id) : kind === "capability" ? find(state.capabilities, id) : undefined;
  return doc ? { kind: kind as Where["kind"], doc } : null;
}

/* Where the steps are, looking into a part: back to what's chosen, then the part. */
function LookingInto({ lens, part }: { lens: { name: string } | null; part: Where }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
      <Box component="a" href={withParam("in", null)} sx={{ fontSize: 14, fontWeight: 500, color: "text.secondary" }}>
        {lens ? lens.name : "Steps"}
      </Box>
      <ChevronRightRoundedIcon aria-hidden sx={{ fontSize: 18, color: "text.disabled" }} />
      <WhereChip where={part} />
    </Box>
  );
}

/* ——— Shared with other pages ——— */

/* A line under the tabs saying what a tab holds. */
export const introSx: SystemStyleObject<Theme> = { maxWidth: 760, mt: -1, mb: 2.5, fontSize: 13.5, color: "text.secondary" };

/* A card: on the paper, ruled, with rounder corners than MUI's Card. */
export const cardSx: SystemStyleObject<Theme> = { bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px" };

/* A group of rows under what they're on, in a card of its own. */
export const groupSx: SystemStyleObject<Theme> = { ...cardSx, mb: 1.5, overflow: "hidden" };

/* A group's heading: what they're on, how many, and anything else at the right, on a faint band. */
export const groupHeadSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: "4px 10px",
  px: 1.75,
  py: 1.25,
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 2.5%, transparent)`,
  borderBottom: 1,
  borderColor: "divider",
};
