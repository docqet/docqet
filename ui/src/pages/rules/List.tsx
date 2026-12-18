// docqet:implements capability:view-rules
import { docHref, type Side } from "../../routes";
import type { DocqetState } from "../../state";
import { Listing } from "../../components/list/Listing";
import { ListPage } from "../../components/list/ListPage";
import { RULE_FIGURE, RULE_LEAD, ruleCards, ruleFilters, ruleItem, ruleOrders } from "../../components/doc/RuleList";

/* What each side's page says: what its rules are about, and who keeps to them. */
const SAYS: Record<Side, { lede: string; nobody: string; empty: string }> = {
  product: {
    lede: "What must the software always do, or never do? Each rule, how many features and capabilities keep to it, and whether a known gap says one doesn't yet.",
    nobody: "no capability or area follows",
    empty: "No product rules are written down yet.",
  },
  technical: {
    lede: "What must always be true of how it's built? Each rule, how many mechanisms and components keep to it, and whether a known gap says one doesn't yet.",
    nobody: "no mechanism or component follows",
    empty: "No technical rules are written down yet.",
  },
};

/*
 * One side's rules: the product's, on what the software does, under Product
 * in the side nav, or the technical ones, on how it's built, under
 * Technical. The two pages are the same but for the rules they hold. A list,
 * since each is read for what must hold, as every list of rules is: those
 * with the most known gaps first, each with its description, where it comes
 * from, its evidence, how many keep to it, and how many known gaps say it
 * isn't held yet.
 */
export default function RulesPage({ state, kind }: { state: DocqetState; kind: Side }) {
  const rules = state.rules.filter((r) => r.kind === kind);
  const says = SAYS[kind];
  return (
    <ListPage title="Rules" lede={says.lede} cards={ruleCards(state, rules, says.nobody)}>
      <Listing
        rows={rules}
        rowKey={(r) => r.id}
        href={(r) => docHref("rule", r.id)}
        of={{ one: "rule", many: "rules" }}
        term="rule"
        search={(r) => `${r.name} ${r.id} ${r.description ?? ""} ${r.source ?? ""} ${r.references.map((x) => x.name).join(" ")}`}
        filters={ruleFilters(state)}
        orders={ruleOrders(state)}
        item={(r) => ruleItem(state, r)}
        leadWidth={RULE_LEAD}
        figureWidth={RULE_FIGURE}
        empty={says.empty}
      />
    </ListPage>
  );
}
