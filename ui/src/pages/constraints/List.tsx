// docqet:implements capability:view-constraints
import { docHref, type Route } from "../../routes";
import type { DocqetState } from "../../state";
import { Listing } from "../../components/list/Listing";
import { ListPage } from "../../components/list/ListPage";
import { RULE_FIGURE, RULE_LEAD, followedCards, followedFilters, followedOrders, ruleItem, type Followed } from "../../components/doc/RuleList";

/*
 * What the software must keep to that whoever decides its rules didn't choose: a list,
 * laid out as the Rules page is, since a constraint is a rule that comes
 * from outside and is read the same way: those with the most known gaps
 * first, each with what it requires, where it comes from, its evidence,
 * how many things keep to it, following or respecting it, and how many
 * known gaps say it isn't held yet.
 */
export default function ConstraintsPage({ state }: { state: DocqetState; route: Route }) {
  const rows: Followed[] = state.constraints.map((doc) => ({ kind: "constraint", doc }));
  return (
    <ListPage
      title="Constraints"
      lede="What must it keep to that whoever decides its rules couldn't change by deciding to? The rules from outside, how many things keep to each, and whether a known gap says one doesn't yet."
      cards={followedCards(state, rows, { label: "Constraints", term: "constraint", one: "constraint", nobody: "nothing follows or respects" })}
    >
      <Listing
        rows={rows}
        rowKey={(f) => f.doc.id}
        href={(f) => docHref("constraint", f.doc.id)}
        of={{ one: "constraint", many: "constraints" }}
        term="constraint"
        search={(f) =>
          f.kind === "constraint"
            ? `${f.doc.name} ${f.doc.id} ${f.doc.description ?? ""} ${f.doc.source ?? ""} ${f.doc.references.map((r) => r.name).join(" ")}`
            : f.doc.name
        }
        filters={followedFilters(state)}
        orders={followedOrders(state, "constraints")}
        item={(f) => ruleItem(state, f, { tag: false })}
        leadWidth={RULE_LEAD}
        figureWidth={RULE_FIGURE}
        empty="No constraints are written down yet."
      />
    </ListPage>
  );
}
