// docqet:implements capability:view-rules capability:view-concepts
import { ConceptIcon } from "../../components/Concepts";
import { Excerpt } from "../../components/markdown/Markdown";
import { plural } from "../../components/names";
import { docHref, sectionHref, type Route } from "../../routes";
import type { Concept, DocqetState } from "../../state";
import { byName } from "../../components/indexParts";
import { Listing } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";

/*
 * The product's language: what its words mean. A list, since each concept
 * is read for what it means, like a dictionary: A to Z, each with what it
 * means and how many capabilities and rules use it. Its rules have a page
 * of their own.
 */
export default function LanguagePage({ state }: { state: DocqetState; route: Route }) {
  const concepts = state.concepts;
  const unused = concepts.filter((c) => !c.capabilities.length).length;
  const most = [...concepts].sort((a, b) => b.capabilities.length - a.capabilities.length)[0];
  return (
    <ListPage
      title="Language"
      lede={
        <>
          What do the words mean? The product&rsquo;s concepts, A to Z, each in the business&rsquo;s words. The promises it keeps are under{" "}
          <a href={sectionHref("rules")}>Rules</a>.
        </>
      }
      cards={[
        <SpreadStat
          key="spread"
          label="Concepts"
          term="concept"
          value={concepts.length}
          parts={[
            { key: "used", name: "used by a capability", n: concepts.length - unused, color: "primary.main", href: listHref(undefined, { used: "yes" }) },
            { key: "unused", name: "used by nothing", n: unused, color: "text.disabled", href: listHref(undefined, { used: "no" }) },
          ]}
          none="No concepts written down yet"
        />,
        <FirstStat
          key="first"
          label="Most used"
          term="concept"
          name={most?.capabilities.length ? most.name : null}
          note={most ? `Used by ${plural(most.capabilities.length, "capability", "capabilities")}` : undefined}
          href={most ? docHref("concept", most.id) : undefined}
          none={{ value: "None", note: "No capability uses a concept yet" }}
          quiet
        />,
        <CountStat
          key="count"
          label="Used by nothing"
          n={unused}
          note={unused === 1 ? "Concept no capability uses yet" : "Concepts no capability uses yet"}
          none="A capability uses every concept"
          href={listHref(undefined, { used: "no" })}
        />,
      ]}
    >
      <Listing
        rows={concepts}
        rowKey={(c) => c.id}
        href={(c) => docHref("concept", c.id)}
        of={{ one: "concept", many: "concepts" }}
        term="concept"
        search={(c) => `${c.name} ${c.id} ${c.description}`}
        filters={[
          {
            id: "used",
            label: "Used",
            values: ["yes", "no"],
            name: (v) => (v === "yes" ? "By a capability" : "By nothing"),
            of: (c: Concept) => (c.capabilities.length ? "yes" : "no"),
          },
        ]}
        orders={[
          { id: "name", name: "Name", note: "A to Z.", sort: byName },
          {
            id: "used",
            name: "Most used",
            note: "Those the most capabilities use first.",
            sort: (a, b) => b.capabilities.length - a.capabilities.length || byName(a, b),
          },
        ]}
        item={(c) => ({
          lead: <ConceptIcon size={16} />,
          title: c.name,
          body: c.description ? <Excerpt text={c.description} lines={2} /> : undefined,
          meta: [
            c.capabilities.length ? `Used by ${plural(c.capabilities.length, "capability", "capabilities")}` : "Used by no capability",
            ...(c.rules.length ? [`in ${plural(c.rules.length, "rule", "rules")}`] : []),
          ].join(" · "),
        })}
        leadWidth={28}
        empty="No concepts are written down yet."
      />
    </ListPage>
  );
}
