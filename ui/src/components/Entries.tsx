// docqet:implements capability:view-entries
import Box from "@mui/material/Box";
import { EntryIcon, plural } from "./names";
import { DocLink, byName } from "./indexParts";
import { Excerpt } from "./markdown/Markdown";
import { Listing, type ListFilter, type ListGroup, type ListOrder } from "./list/Listing";
import { docHref } from "../routes";
import { entryCapabilities, find, withinOf, type Capability, type DocqetState, type Entry } from "../state";

/*
 * Entries as a list, as concepts are, since each is read for what it takes
 * in: the same on the Entries page and on the tabs that list some, those
 * within an entry, of a concept's kind, or that an initiative uses. Each has
 * its name, what it is in a sentence, and what uses it, under what kind of
 * thing each is, then what it's within.
 */

/* The concept that says what kind of thing an entry is, when it's showing. */
const kindOf = (state: DocqetState, e: Entry) => (e.is ? find(state.concepts, e.is) : undefined);

/* The entries an entry is within, outermost first, as "Math › Fractions"; "" when it's within none. */
const withinText = (state: DocqetState, e: Entry) =>
  withinOf(state.entries, e.id)
    .map((x) => x.name)
    .join(" › ");

/* Where an entry is, in words: what kind of thing it is, then what it's within, as "Topic · Math › Fractions"; "" when neither is known. */
export const entryPlace = (state: DocqetState, e: Entry) => [kindOf(state, e)?.name, withinText(state, e)].filter(Boolean).join(" · ");

/* What a list of entries is of: every entry, or what the page it's on narrows it to, which it then doesn't repeat. */
type Narrowing = {
  /* The concept whose kind they all are, by ID. */
  of?: string;
  /* The entry they're all directly within, by ID. */
  within?: string;
  /* The capabilities whose use is in question, such as an initiative's: each row names those of them that use it. */
  by?: Capability[];
};

/* How many of the capabilities using an entry a row names before it counts the rest. */
const NAMED = 3;

/* What uses an entry, in words: the capabilities in question, named, or how many use it or anything within it. */
function usedBy(state: DocqetState, e: Entry, by?: Capability[]): string {
  if (by) {
    const using = by.filter((c) => c.entries.includes(e.id)).map((c) => c.name);
    const rest = using.length - NAMED;
    return `Used by ${rest > 0 ? `${using.slice(0, NAMED).join(", ")} and ${rest} more` : using.join(", ")}`;
  }
  const n = entryCapabilities(state, e).length;
  return n ? `Used by ${plural(n, "capability", "capabilities")}` : "Used by no capability";
}

/* Filtering by what kind of thing each is, offering only those some row is, by name, then those whose kind isn't showing. */
function kindFilter(state: DocqetState, entries: Entry[]): ListFilter<Entry> {
  const kinds = state.concepts.filter((c) => entries.some((e) => e.is === c.id)).sort(byName);
  return {
    id: "kind",
    label: "Kind",
    values: [...kinds.map((c) => c.id), "none"],
    optional: ["none"],
    name: (v) => (v === "none" ? "Not said" : (find(state.concepts, v)?.name ?? v)),
    of: (e) => kindOf(state, e)?.id ?? "none",
  };
}

/* Filtering by whether any capability uses each, or anything within it. */
const usedFilter = (state: DocqetState): ListFilter<Entry> => ({
  id: "used",
  label: "Used",
  values: ["yes", "no"],
  name: (v) => (v === "yes" ? "By a capability" : "By nothing"),
  of: (e) => (entryCapabilities(state, e).length ? "yes" : "no"),
});

/* Some rows under each entry they're directly within, by its path, and those within none. */
function underParents(state: DocqetState, rows: Entry[], key: string): { loose: Entry[]; groups: ListGroup<Entry>[] } {
  const loose: Entry[] = [];
  const held = new Map<Entry, Entry[]>();
  for (const e of [...rows].sort(byName)) {
    const parent = withinOf(state.entries, e.id).at(-1);
    if (parent) held.set(parent, [...(held.get(parent) ?? []), e]);
    else loose.push(e);
  }
  const groups = [...held]
    .map(([parent, rows]) => ({ parent, rows, path: [withinText(state, parent), parent.name].filter(Boolean).join(" › ") }))
    .sort((a, b) => a.path.localeCompare(b.path))
    .map(({ parent, rows, path }): ListGroup<Entry> => ({
      key: `${key}/${parent.id}`,
      head: <DocLink kind="entry" id={parent.id} name={path} />,
      rows,
      here: `entry:${parent.id}`,
      href: docHref("entry", parent.id),
    }));
  return { loose, groups };
}

/* Under what kind of thing each is, by name, then under what it's within, leaving out whichever the page says. */
function placeOrder(state: DocqetState, { of, within }: Narrowing): ListOrder<Entry, ListGroup<Entry>> {
  return {
    id: "kind",
    name: of ? "Within" : "Kind",
    note: of
      ? "Under what each is within, by name."
      : within
        ? "Under what kind of thing each is, by name."
        : "Under what kind of thing each is, then what it's within, by name.",
    groups: (rows) => {
      if (of) {
        const { loose, groups } = underParents(state, rows, "within");
        return loose.length ? [...groups, { key: "loose", head: "Within no other", rows: loose, here: "loose" }] : groups;
      }
      const kinds = state.concepts.filter((c) => rows.some((e) => e.is === c.id)).sort(byName);
      const inKind = (key: string, these: Entry[]) => {
        const { loose, groups } = within ? { loose: [...these].sort(byName), groups: [] } : underParents(state, these, key);
        return { key, rows: loose, groups, here: key };
      };
      const unsaid = rows.filter((e) => !kindOf(state, e));
      return [
        ...kinds.map((c): ListGroup<Entry> => ({
          ...inKind(
            `concept:${c.id}`,
            rows.filter((e) => e.is === c.id),
          ),
          head: <DocLink kind="concept" id={c.id} name={c.name} sx={{ fontWeight: 700 }} />,
          href: docHref("concept", c.id),
        })),
        ...(unsaid.length ? [{ ...inKind("no-kind", unsaid), head: "Kind not said" }] : []),
      ];
    },
  };
}

const NAME_ORDER: ListOrder<Entry, ListGroup<Entry>> = { id: "name", name: "Name", note: "A to Z.", sort: byName };
const usedOrder = (state: DocqetState): ListOrder<Entry, ListGroup<Entry>> => ({
  id: "used",
  name: "Most used",
  note: "Those the most capabilities use, or use something within, first.",
  sort: (a, b) => entryCapabilities(state, b).length - entryCapabilities(state, a).length || byName(a, b),
});

export function EntryList({ state, entries, titled = false, ...on }: Narrowing & { state: DocqetState; entries: Entry[]; titled?: boolean }) {
  /* On a concept's page, with nothing within anything, there's nothing to group by. */
  const placed = !on.of || entries.some((e) => withinOf(state.entries, e.id).length);
  return (
    <Listing
      rows={entries}
      rowKey={(e) => e.id}
      href={(e) => docHref("entry", e.id)}
      of={{ one: "entry", many: "entries" }}
      title={titled ? undefined : null}
      term="entry"
      search={(e) => `${e.name} ${e.id} ${e.description} ${entryPlace(state, e)}`}
      filters={[...(on.of ? [] : [kindFilter(state, entries)]), ...(on.by ? [] : [usedFilter(state)])]}
      orders={[...(placed ? [placeOrder(state, on)] : []), NAME_ORDER, ...(on.by ? [] : [usedOrder(state)])]}
      item={(e, at) => ({
        lead: <EntryIcon size={16} />,
        title: e.name,
        body: e.description ? <Excerpt text={e.description} lines={2} /> : undefined,
        meta: [
          /* Under a band, the band says where it is. */
          ...(at.here ? [] : [on.of ? null : kindOf(state, e)?.name, on.within ? null : withinText(state, e)]),
          usedBy(state, e, on.by),
          e.parts.length ? `${plural(e.parts.length, "entry", "entries")} within it` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      })}
      leadWidth={28}
      empty="No entries are written down yet."
    />
  );
}

/* Which of an entry and what's within it, `all`, a capability uses, one under another, since it may use only a part. */
export function EntriesUsed({ capability, entry, all }: { capability: Capability; entry: Entry; all: Entry[] }) {
  return (
    <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 0.5, minWidth: 0 }}>
      {all
        .filter((e) => capability.entries.includes(e.id))
        .map((e) =>
          e === entry ? <span key={e.id}>{e.name}</span> : <DocLink key={e.id} kind="entry" id={e.id} name={e.name} icon={false} sx={{ fontWeight: 500 }} />,
        )}
    </Box>
  );
}
