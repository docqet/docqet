// docqet:implements capability:view-entries
import { EntryList } from "../../components/Entries";
import { plural } from "../../components/names";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { docHref, sectionHref, type Route } from "../../routes";
import { entryCapabilities, type DocqetState } from "../../state";

/*
 * The known things the product's concepts name, such as each topic or payment
 * method: a list, laid out as the Concepts page is, under what kind of thing
 * each is and what it's within. An entry is used when a capability uses it or
 * anything within it. Entries are optional, so the side nav has this page
 * only when the product has some.
 */
export default function EntriesPage({ state }: { state: DocqetState; route: Route }) {
  const entries = state.entries;
  const uses = new Map(entries.map((e) => [e, entryCapabilities(state, e).length]));
  const unused = entries.filter((e) => !uses.get(e)).length;
  /* One that holds others is used by whatever uses them, so it would always be first. */
  const most = entries.filter((e) => !e.parts.length).sort((a, b) => uses.get(b)! - uses.get(a)!)[0];
  const used = most ? uses.get(most)! : 0;
  return (
    <ListPage
      title="Entries"
      marks={<StabilityMark level="prototype" feature="Entries" />}
      lede={
        <>
          Which ones are there? The known things the product&rsquo;s <a href={sectionHref("concepts")}>concepts</a> name, such as each topic or payment method,
          under what kind of thing each is.
        </>
      }
      cards={[
        <SpreadStat
          key="spread"
          label="Entries"
          term="entry"
          value={entries.length}
          parts={[
            { key: "used", name: "used by a capability", n: entries.length - unused, color: "primary.main", href: listHref(undefined, { used: "yes" }) },
            { key: "unused", name: "used by nothing", n: unused, color: "text.disabled", href: listHref(undefined, { used: "no" }) },
          ]}
          none="No entries written down yet"
        />,
        <FirstStat
          key="first"
          label="Most used"
          term="entry"
          name={used ? most.name : null}
          note={used ? `Used by ${plural(used, "capability", "capabilities")}` : undefined}
          href={used ? docHref("entry", most.id) : undefined}
          none={{ value: "None", note: "No capability uses an entry yet" }}
          quiet
        />,
        <CountStat
          key="count"
          label="Used by nothing"
          n={unused}
          note={unused === 1 ? "Entry no capability uses yet" : "Entries no capability uses yet"}
          none="A capability uses every entry"
          href={listHref(undefined, { used: "no" })}
        />,
      ]}
    >
      <EntryList state={state} entries={entries} titled />
    </ListPage>
  );
}
