// docqet:implements capability:find-the-next-step component:steps-page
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
import { ReadFallback } from "../../components/ReadFallback";

/*
 * What would make it more ready: its steps, through the lenses, grouped by
 * kind, gaps to close, promotions and decisions to answer, each kind most
 * first. Every gap is on the Gaps page, and every open decision on the
 * Decisions page.
 *
 * A doc page's rolled-up step opens here with `for` naming that doc and
 * `in` its part, so the part's steps add what they add to that doc. Nothing
 * here chooses `for`: the lenses say what's showing.
 *
 * `in` is the way here, every part opened in turn, such as
 * `area:guests,feature:stays`, and the steps are those of the last. Opening
 * a rolled-up row adds its part to the way, so however a part was reached,
 * through whichever area, feature or lens, the breadcrumb leads back the
 * same way, a part at a time.
 */
export default function StepsPage({ state }: { state: DocqetState; route: Route }) {
  const search = new URLSearchParams(window.location.search);
  const lens = forOf(state, search.get("for"));
  /* The parts opened to get here, and the last of them, such as a feature of a persona's: its steps, each adding what it adds to that. */
  const trail = trailOf(state, search.get("in"));
  const part = trail.at(-1) ?? null;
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
            first. Every open gap is under <a href={sectionHref("gaps")}>Gaps</a>, and every open decision under{" "}
            <a href={sectionHref("decisions")}>Decisions</a>.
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
          title={part ? <LookingInto lens={lens} trail={trail} /> : "Steps"}
          term={part ? undefined : "step"}
          note={
            part
              ? `Its steps one level down, each adding what it adds to ${lens ? lens.name : "everything showing"}, so they read the same as the row you opened.`
              : STEPS_NOTE
          }
        >
          <StepSections state={state} readiness={readiness} forRef={lens?.key ?? null} trail={trail.map(refOf)} here={part?.doc} />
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

/* A part as a reference, as `in` names it: `feature:stays`. */
const refOf = (part: Where) => `${part.kind}:${part.doc.id}`;

/* The parts an `in` names, in the order they were opened, leaving out any that isn't an area, feature or capability showing. */
function trailOf(state: DocqetState, refs: string | null): Where[] {
  return (refs ?? "")
    .split(",")
    .map((ref) => partOf(state, ref))
    .filter((part): part is Where => part !== null);
}

/* The part a reference names, an area, feature or capability showing, or null. */
function partOf(state: DocqetState, ref: string): Where | null {
  const colon = ref.indexOf(":");
  if (colon < 0) return null;
  const kind = ref.slice(0, colon);
  const id = ref.slice(colon + 1);
  const doc =
    kind === "area" ? find(state.areas, id) : kind === "feature" ? find(state.features, id) : kind === "capability" ? find(state.capabilities, id) : undefined;
  return doc ? { kind: kind as Where["kind"], doc } : null;
}

/*
 * Where the steps are, looking into a part: back to what's chosen, then each
 * part opened on the way here, each leading back to its steps, then the part
 * they're of.
 */
function LookingInto({ lens, trail }: { lens: { name: string } | null; trail: Where[] }) {
  const chevron = <ChevronRightRoundedIcon aria-hidden sx={{ fontSize: 18, color: "text.disabled" }} />;
  return (
    <Box component="nav" aria-label="Breadcrumb" sx={{ display: "inline-flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}>
      <Box component="a" href={withParam("in", null)} sx={{ fontSize: 14, fontWeight: 500, color: "text.secondary" }}>
        {lens ? lens.name : "Steps"}
      </Box>
      {trail.map((part, i) => (
        <Box component="span" key={refOf(part)} sx={{ display: "inline-flex", alignItems: "center", gap: 1, minWidth: 0 }}>
          {chevron}
          {i < trail.length - 1 ? (
            <Box
              component="a"
              href={withParam(
                "in",
                trail
                  .slice(0, i + 1)
                  .map(refOf)
                  .join(","),
              )}
              sx={{ display: "inline-flex", minWidth: 0, borderRadius: "5px", opacity: 0.8, "&:hover, &:focus-visible": { opacity: 1 } }}
            >
              <WhereChip where={part} />
            </Box>
          ) : (
            <Box component="span" aria-current="page" sx={{ display: "inline-flex", minWidth: 0 }}>
              <WhereChip where={part} />
            </Box>
          )}
        </Box>
      ))}
    </Box>
  );
}
