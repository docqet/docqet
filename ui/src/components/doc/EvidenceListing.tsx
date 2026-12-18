import { useId, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import IconButton from "@mui/material/IconButton";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import FactCheckOutlinedIcon from "@mui/icons-material/FactCheckOutlined";
import { CodeBox, PlaceLink, PlaceName, canRead, where } from "../code/CodePlace";
import { DocLink, byName } from "../indexParts";
import { Listing, type ListFilter, type ListGroup, type ListItem, type ListOrder } from "../list/Listing";
import { docOf, projectName, refParts, type DocqetState, type Evidence, type EvidencePlace } from "../../state";
import type { DocKind } from "../../routes";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";

type Verb = keyof Evidence;
type Row = { verb: Verb; place: EvidencePlace };

const VERBS: Record<Verb, { head: string; says: string; none: string; icon: ReactNode }> = {
  verifies: { head: "Verified by", says: "Verifies", none: "Nothing verifies it.", icon: <FactCheckOutlinedIcon sx={{ fontSize: 16 }} /> },
  implements: { head: "Implemented by", says: "Implements", none: "Nothing implements it.", icon: <CodeRoundedIcon sx={{ fontSize: 16 }} /> },
};
const VERB_ORDER: Verb[] = ["verifies", "implements"];

/* What evidence with no scope is for. */
const EVERYTHING = "everything";
const scopesOf = ({ place }: Row) => (place.scope?.length ? place.scope : [EVERYTHING]);

const SCOPE_TYPES = ["area", "feature", "capability"];
const byPlace = (a: Row, b: Row) => VERB_ORDER.indexOf(a.verb) - VERB_ORDER.indexOf(b.verb) || where(a.place).localeCompare(where(b.place));

/* Everything first, then areas, features and capabilities, by the widest each is for. */
const rank = (refs: string[]) => SCOPE_TYPES.indexOf(refParts(refs[0]).type);

/* How many of what a place is for are named before the rest are counted. */
const NAMED = 3;
const someOf = (names: string[]) => (names.length > NAMED ? `${names.slice(0, NAMED).join(", ")} and ${names.length - NAMED} more` : names.join(", "));

/* One thing a band's places are for, as a chip, so several in a row read as several. */
const chipSx: SystemStyleObject<Theme> = {
  px: 1,
  py: "2px",
  gap: "5px",
  fontSize: 12.5,
  bgcolor: "background.paper",
  border: 1,
  borderColor: "divider",
  borderRadius: 999,
  "&:hover": { color: "primary.main", borderColor: "primary.main" },
};

/* Whether a place verifies or implements it, in a word beside its mark. */
function VerbMark({ verb, words }: { verb: Verb; words: string }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
      <Box component="span" aria-hidden sx={{ display: "inline-flex", color: "text.secondary" }}>
        {VERBS[verb].icon}
      </Box>
      {words}
    </Box>
  );
}

/* What the places under a band are for, each a link, with the rest of a long list counted, and named on hover. */
function ScopeHead({ refs, named }: { refs: string[]; named: (ref: string) => string }) {
  const rest = refs.slice(NAMED);
  return (
    <Box component="span" sx={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, minWidth: 0 }}>
      <Box component="span" sx={{ mr: 0.25, fontSize: 12.5, fontWeight: 500, color: "text.secondary" }}>
        Applies to
      </Box>
      {refs[0] === EVERYTHING
        ? "everything that follows the rule"
        : refs.slice(0, NAMED).map((ref) => {
            const { type, id } = refParts(ref);
            return <DocLink key={ref} kind={type as DocKind} id={id} name={named(ref)} sx={chipSx} />;
          })}
      {rest.length ? (
        <Tooltip title={rest.map(named).join(", ")}>
          <Box component="span" tabIndex={0} sx={{ fontWeight: 500, color: "text.secondary" }}>
            and {rest.length} more
          </Box>
        </Tooltip>
      ) : null}
    </Box>
  );
}

/*
 * The places in the code that verify or implement something, from their
 * annotations, the same on every doc's Evidence tab: each with its file and
 * lines, what it does, and its code under it. Where some of a rule's
 * evidence says what it's for, they're under each thing it's for, so one
 * game's never reads as another's: first what's for everything that follows
 * the rule, then what's for several things, then for one. Each place is
 * there once, however many it's for. Otherwise they're under whether they
 * verify or implement it.
 */
export function EvidenceListing({ state, evidence }: { state: DocqetState; evidence: Evidence }) {
  const rows = VERB_ORDER.flatMap((verb) => evidence[verb].map((place): Row => ({ verb, place })));
  const scoped = rows.some((r) => r.place.scope?.length);
  const several = state.projects.length > 1;
  /* Each place's code shows until it's folded away. */
  const [folded, setFolded] = useState<ReadonlySet<string>>(new Set());
  const listId = useId();
  const keyOf = (r: Row) => `${r.verb}:${r.place.project}:${where(r.place)}:${r.place.scope?.join() ?? ""}`;
  const fold = (key: string) => setFolded((was) => (was.has(key) ? new Set([...was].filter((k) => k !== key)) : new Set([...was, key])));
  /* The projects whose code can't be read, said once under the list rather than on each place. */
  const unread = [...new Set(rows.filter((r) => !canRead(state, r.place)).map((r) => r.place.project))];
  const named = (ref: string) => {
    const { type, id } = refParts(ref);
    return ref === EVERYTHING ? "Everything that follows the rule" : (docOf(state, type, id)?.name ?? id);
  };
  const ranked = [...new Set(rows.flatMap(scopesOf))]
    .map((ref) => ({ ref, rank: SCOPE_TYPES.indexOf(refParts(ref).type), name: named(ref) }))
    .sort((a, b) => a.rank - b.rank || byName(a, b))
    .map((s) => s.ref);
  /* What a place is for, in that order, so two for the same things are for them in the same order. */
  const inOrder = (r: Row) => ranked.filter((ref) => scopesOf(r).includes(ref));

  const scopeOrder: ListOrder<Row, ListGroup<Row>> = {
    id: "for",
    name: "What it applies to",
    note: "Under what each is evidence for, those for the most first.",
    groups: (shown) => {
      const sets = new Map<string, { refs: string[]; rows: Row[] }>();
      for (const r of shown) {
        const refs = inOrder(r);
        const set = sets.get(refs.join()) ?? { refs, rows: [] };
        set.rows.push(r);
        sets.set(refs.join(), set);
      }
      return [...sets.entries()]
        .sort(([, a], [, b]) => rank(a.refs) - rank(b.refs) || b.refs.length - a.refs.length || ranked.indexOf(a.refs[0]) - ranked.indexOf(b.refs[0]))
        .map(([key, { refs, rows }]) => ({ key, head: <ScopeHead refs={refs} named={named} />, rows: rows.sort(byPlace), here: "for" }));
    },
  };
  const verbOrder: ListOrder<Row, ListGroup<Row>> = {
    id: "does",
    name: "Verified or implemented",
    note: "Those that verify it, then those that implement it.",
    groups: (shown) =>
      VERB_ORDER.map((verb) => ({
        key: verb,
        head: <VerbMark verb={verb} words={VERBS[verb].head} />,
        rows: shown.filter((r) => r.verb === verb).sort(byPlace),
        empty: VERBS[verb].none,
        here: verb,
      })),
  };
  const scopeFilter: ListFilter<Row> = { id: "for", label: "Applies to", values: ranked, name: named, of: scopesOf };
  const verbFilter: ListFilter<Row> = { id: "does", label: "Evidence", values: VERB_ORDER, name: (v) => VERBS[v as Verb].says, of: (r) => r.verb };

  /* What a place is for, where its band doesn't say and some of the rule's evidence isn't for everything. */
  const isFor = (r: Row, here?: string) => {
    if (!scoped || here === "for") return null;
    const refs = inOrder(r);
    return refs[0] === EVERYTHING ? "Applies to everything that follows the rule" : `Applies only to ${someOf(refs.map(named))}`;
  };

  const item = (r: Row, { here }: { here?: string }): ListItem => {
    const key = keyOf(r);
    const readable = canRead(state, r.place);
    const open = readable && !folded.has(key);
    const body = `${listId}-${key}`;
    return {
      lead: readable ? (
        <IconButton
          size="small"
          aria-expanded={open}
          aria-controls={body}
          aria-label={`${open ? "Hide" : "Show"} the code at ${where(r.place)}`}
          onClick={() => fold(key)}
          sx={{ my: "-4px", ml: "-5px", p: "3px", color: "text.disabled", "&:hover": { color: "text.primary" } }}
        >
          <ExpandMoreRoundedIcon sx={{ fontSize: 18, transition: "transform 120ms", transform: open ? "none" : "rotate(-90deg)" }} />
        </IconButton>
      ) : (
        <CodeRoundedIcon aria-hidden sx={{ fontSize: 15, color: "text.disabled" }} />
      ),
      title: (
        <Box
          component="span"
          onClick={readable ? () => fold(key) : undefined}
          sx={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "2px 8px", fontWeight: 400, cursor: readable ? "pointer" : undefined }}
        >
          <PlaceName place={r.place} />
        </Box>
      ),
      meta: [several && r.place.project ? projectName(state, r.place.project) : null, isFor(r, here)].filter(Boolean).join(" · ") || undefined,
      figure: (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, fontSize: 12.5, color: "text.secondary" }}>
          {here === r.verb ? null : <VerbMark verb={r.verb} words={VERBS[r.verb].says} />}
          <PlaceLink state={state} place={r.place} />
        </Box>
      ),
      under: open ? <CodeBox state={state} place={r.place} id={body} /> : undefined,
    };
  };

  return (
    <>
      <Listing
        rows={rows}
        rowKey={keyOf}
        /* A place has no page here: its link, at its right, opens it in the repository. */
        href={() => undefined}
        of={{ one: "place", many: "places" }}
        title={null}
        search={
          rows.length > 1
            ? (r) => `${r.place.file} ${r.place.project ? projectName(state, r.place.project) : ""} ${scopesOf(r).map(named).join(" ")}`
            : undefined
        }
        filters={rows.length > 1 ? [...(scoped ? [scopeFilter] : []), verbFilter] : []}
        orders={scoped ? [scopeOrder, verbOrder] : [verbOrder]}
        item={item}
        leadWidth={28}
        empty="Nothing in the code says it verifies or implements it."
      />
      {unread.length ? (
        <Box component="p" sx={{ mt: 1.25, fontSize: 12.5, color: "text.disabled" }}>
          {several ? `Code from ${unread.map((id) => (id ? projectName(state, id) : "this project")).join(", ")}` : "The code"} isn&rsquo;t shown here:{" "}
          {unread.length > 1 ? "their docqet.yaml files don’t say where their files can be read." : "its docqet.yaml doesn’t say where its files can be read."}
        </Box>
      ) : null}
    </>
  );
}
