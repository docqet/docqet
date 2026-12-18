// docqet:implements capability:view-findings
import Box from "@mui/material/Box";
import { DOC_KINDS, docHref, type DocKind, type Route } from "../../routes";
import { tagSx } from "../../components/doc/DocPage";
import { KindIcon } from "../../components/indexParts";
import { find, type Doc, type DocqetState, type Finding } from "../../state";
import { Listing, type ListGroup } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";

/*
 * What's wrong in the docs, as the indexer and combining found it: a list,
 * since each is read for what it says is wrong. Grouped by kind by default:
 * duplicate IDs first, since a doc declared twice, as in two projects, is the
 * one to settle before anything else reads true, then the other kinds, the
 * most common first. Advisory findings come last, each tagged as advisory, since they're
 * worth a look but never fail a check. Each says what's wrong, and opens
 * what it's about where that's showing.
 */
export default function FindingsPage({ state }: { state: DocqetState; route: Route }) {
  const findings = state.findings;
  const failing = findings.filter((f) => !f.advisory);
  const first = [...failing].sort(byKind)[0] ?? null;
  const duplicates = findings.filter((f) => f.type === "duplicate-id").length;
  return (
    <ListPage
      title="Findings"
      lede="What's wrong in the docs? Docs declared twice first, then mistakes such as links to things that don't exist, then advice that never fails the check."
      cards={[
        <SpreadStat
          key="spread"
          label="Findings"
          value={findings.length}
          parts={[
            { key: "failing", name: "fail the check", n: failing.length, color: "error.main", href: listHref(undefined, { check: "fails" }) },
            {
              key: "advisory",
              name: "advisory",
              n: findings.length - failing.length,
              color: "text.disabled",
              href: listHref(undefined, { check: "advisory" }),
            },
          ]}
          none="The docs hold together"
        />,
        <FirstStat
          key="first"
          label="Fix first"
          name={first ? subjectName(state, first) : null}
          note={first ? (TYPES[first.type]?.name ?? first.type) : undefined}
          href={first ? subjectHref(state, first) : undefined}
          none={{ value: "Nothing", note: "Nothing fails the check" }}
        />,
        <CountStat
          key="count"
          label="Declared twice"
          n={duplicates}
          note="Docs with an ID another already has, such as one declared in two projects"
          none="Every doc is declared once"
          href={listHref(undefined, { kind: "duplicate-id" })}
        />,
      ]}
    >
      <Listing
        rows={findings}
        rowKey={(f) => `${f.type}:${f.subject}:${f.message}`}
        href={(f) => subjectHref(state, f)}
        of={{ one: "finding", many: "findings" }}
        search={(f) => `${f.subject} ${subjectName(state, f)} ${f.target ?? ""} ${f.message} ${TYPES[f.type]?.name ?? f.type}`}
        filters={[
          {
            id: "check",
            label: "Check",
            values: ["fails", "advisory"],
            name: (v) => (v === "fails" ? "Fails it" : "Advisory"),
            of: (f: Finding) => (f.advisory ? "advisory" : "fails"),
          },
          {
            id: "kind",
            label: "Kind",
            values: kindsOf(findings),
            name: (v) => TYPES[v]?.name ?? v,
            of: (f: Finding) => f.type,
          },
        ]}
        orders={[
          { id: "kind", name: "Kind", note: "By kind: duplicate IDs first, then the most common, then advice that never fails the check.", groups: groupsOf },
          { id: "about", name: "What it's about", note: "By what each is about.", sort: (a, b) => a.subject.localeCompare(b.subject) },
        ]}
        item={(f) => ({
          lead: (
            <Box
              component="span"
              sx={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: f.advisory ? "text.disabled" : "error.main" }}
            >
              {f.advisory ? "Advice" : "Fails"}
            </Box>
          ),
          title: (
            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "7px", minWidth: 0 }}>
              {docKindOf(f) ? <KindIcon kind={docKindOf(f)!} /> : null}
              {subjectName(state, f)}
            </Box>
          ),
          tags: f.advisory ? (
            <Box component="span" sx={tagSx}>
              Advisory
            </Box>
          ) : undefined,
          body: f.message,
          meta: TYPES[f.type]?.name ?? f.type,
        })}
        leadWidth={52}
        empty="No findings: the docs hold together."
      />
    </ListPage>
  );
}

/* Failing kinds before advisory ones; within each, duplicate IDs first, then the most common, then by name. */
function kindsOf(findings: Finding[]): string[] {
  const count = (type: string) => findings.filter((f) => f.type === type).length;
  const advisory = (type: string) => Number(findings.some((f) => f.type === type && f.advisory) && !findings.some((f) => f.type === type && !f.advisory));
  return [...new Set(findings.map((f) => f.type))].sort((a, b) => advisory(a) - advisory(b) || rank(a) - rank(b) || count(b) - count(a) || a.localeCompare(b));
}

/* In the order of their kinds, then by what they're about. */
const byKind = (a: Finding, b: Finding) => Number(a.advisory) - Number(b.advisory) || rank(a.type) - rank(b.type) || a.subject.localeCompare(b.subject);

/* A group per kind, failing before advisory, each with what the kind means. */
function groupsOf(findings: Finding[]): ListGroup<Finding>[] {
  return [false, true].flatMap((advisory) => {
    const these = findings.filter((f) => f.advisory === advisory);
    return kindsOf(these).map((type) => ({
      key: `${advisory ? "advisory" : "failing"}:${type}`,
      head: (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
          {TYPES[type]?.name ?? type}
          {advisory ? (
            <Box component="span" sx={tagSx}>
              Advisory
            </Box>
          ) : null}
        </Box>
      ),
      figure: TYPES[type] ? (
        <Box component="span" sx={{ fontSize: 12.5, fontWeight: 400, color: "text.secondary" }}>
          {TYPES[type].note}
        </Box>
      ) : undefined,
      rows: these.filter((f) => f.type === type).sort((a, b) => a.subject.localeCompare(b.subject)),
    }));
  });
}

/* Each kind of finding, as the spec lists them, named and said in a line. */
const TYPES: Record<string, { name: string; note: string }> = {
  "duplicate-id": {
    name: "Duplicate IDs",
    note: "Two docs of a kind share an ID: in one project, or a product doc declared in two projects, or a project contributing to a capability twice.",
  },
  "unknown-id": { name: "Links to nothing", note: "A link, annotation or a gap's rule names a doc, gap or tradeoff that doesn't exist." },
  "invalid-frontmatter": { name: "Invalid fields", note: "A required field is missing, or a value isn't allowed, such as a link of the wrong type." },
  "broken-link": { name: "Broken links", note: "A relative link in a doc's body or a text value doesn't resolve." },
  "unlinked-rule": { name: "Rules nothing follows", note: "No capability or area follows the product rule." },
  "followed-elsewhere": {
    name: "Followed elsewhere",
    note: "No capability or area in this project follows the product rule, for one in another project of the product to.",
  },
  "solves-no-problem": {
    name: "Solves no problem",
    note: "A feature that names no problem it solves, or a capability no problem its feature solves relies on, so nothing says who it's for: write the problem down, or consider taking it out.",
  },
  "kept-by-nothing": {
    name: "Kept by nothing",
    note: "A technical rule no mechanism or component follows, so nothing says the software keeps to it.",
  },
  "defined-elsewhere": {
    name: "Defined elsewhere",
    note: "A link or annotation names a product doc this project doesn't declare, for another project of the product to.",
  },
  "unknown-outcome": {
    name: "Unknown outcomes",
    note: "An outcome that a gap, tradeoff or decision affects, or that a mechanism or component says it meets, isn't in the rubric.",
  },
};

/* A doc declared twice before the rest. */
const FIRST = ["duplicate-id"];
const rank = (type: string) => (FIRST.includes(type) ? FIRST.indexOf(type) : FIRST.length);

/* The kind of doc a finding is about, where it's one. */
function docKindOf(finding: Finding): DocKind | null {
  const type = finding.subject.slice(0, finding.subject.indexOf(":"));
  return (DOC_KINDS as string[]).includes(type) ? (type as DocKind) : null;
}

/* The doc a finding is about, when it's showing. */
function subjectDoc(state: DocqetState, finding: Finding): Doc | undefined {
  const kind = docKindOf(finding);
  return kind ? find(docsOf(state, kind), finding.subject.slice(finding.subject.indexOf(":") + 1)) : undefined;
}

/* What a finding is about: the doc's name when it's showing; else its reference, as written. */
const subjectName = (state: DocqetState, finding: Finding) => subjectDoc(state, finding)?.name ?? finding.subject;

/* The page of what a finding is about, when it's showing. */
function subjectHref(state: DocqetState, finding: Finding): string | undefined {
  const doc = subjectDoc(state, finding);
  return doc ? docHref(docKindOf(finding)!, doc.id) : undefined;
}

function docsOf(state: DocqetState, kind: DocKind): Doc[] {
  switch (kind) {
    case "area":
      return state.areas;
    case "feature":
      return state.features;
    case "capability":
      return state.capabilities;
    case "concept":
      return state.concepts;
    case "entry":
      return state.entries;
    case "persona":
      return state.personas;
    case "problem":
      return state.problems;
    case "initiative":
      return state.initiatives;
    case "mechanism":
      return state.mechanisms;
    case "component":
      return state.components;
    case "rule":
      return state.rules;
    case "gap":
      return state.gaps;
    case "decision":
      return state.decisions;
    case "tradeoff":
      return state.tradeoffs;
    case "quality":
      return state.qualities;
    case "outcome":
      return state.outcomes;
  }
}
