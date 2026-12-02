// docqet:implements capability:view-rules
import type { Route } from "../../routes";
import { docHref } from "../../routes";
import type { DocqetState } from "../../state";
import { Listing } from "../../components/list/Listing";
import { ListPage } from "../../components/list/ListPage";
import { RULE_FIGURE, RULE_LEAD, followedCards, followedFilters, followedOrders, ruleItem, type Followed } from "../../components/doc/RuleList";

/*
 * The product's rules: the promises the software keeps, which the business
 * decided. A list, since each is read for what it promises, as every list
 * of rules is, laid out as the Constraints page is: those with the most
 * known gaps first, each with why it exists, its evidence, how many keep
 * to it, and how many known gaps say it isn't held yet. Constraints, the
 * rules that come from outside, are under Problem.
 */
export default function RulesPage({ state }: { state: DocqetState; route: Route }) {
  const rows: Followed[] = state.rules.map((doc) => ({ kind: "rule", doc }));
  return (
    <ListPage
      title="Rules"
      lede="What must always be true, or never happen? The promises the software keeps, which the business decided, how many capabilities keep to each, and whether a known gap says one doesn't yet."
      cards={followedCards(state, rows, { label: "Rules", term: "rule", one: "rule", nobody: "no capability follows" })}
    >
      <Listing
        rows={rows}
        rowKey={(f) => f.doc.id}
        href={(f) => docHref("rule", f.doc.id)}
        of={{ one: "rule", many: "rules" }}
        term="rule"
        search={(f) => `${f.doc.name} ${f.doc.id} ${f.doc.why ?? ""}`}
        filters={followedFilters(state)}
        orders={followedOrders(state, "rules")}
        item={(f) => ruleItem(state, f)}
        leadWidth={RULE_LEAD}
        figureWidth={RULE_FIGURE}
        empty="No rules are written down yet."
      />
    </ListPage>
  );
}
