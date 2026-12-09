// docqet:implements capability:view-rules
import Tooltip from "@mui/material/Tooltip";
import type { Route } from "../../routes";
import { docHref } from "../../routes";
import type { DocqetState, Rule, RuleKind } from "../../state";
import { Listing, type ListFilter, type ListOrder } from "../../components/list/Listing";
import { ListPage } from "../../components/list/ListPage";
import { RULE_FIGURE, RULE_LEAD, followedCards, followedFilters, followedOrders, ruleItem, type Followed } from "../../components/doc/RuleList";

/*
 * The product's rules: the promises the software keeps, which the business
 * decided. A list, since each is read for what it promises, as every list
 * of rules is, laid out as the Constraints page is: those with the most
 * known gaps first, each with its kind, its description, its evidence, how
 * many keep to it, and how many known gaps say it isn't held yet, narrowed
 * or ordered by kind too. Constraints, the rules that come from outside,
 * are under Problem.
 */
export default function RulesPage({ state }: { state: DocqetState; route: Route }) {
  const rows: Followed[] = state.rules.map((doc) => ({ kind: "rule", doc }));
  const orders = followedOrders(state, "rules");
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
        search={(f) => `${f.doc.name} ${f.doc.id} ${f.doc.description ?? ""} ${kindOf(f)?.name ?? ""}`}
        filters={[kindFilter(state.rules), ...followedFilters(state)]}
        orders={[...orders.slice(0, 2), KIND_ORDER, ...orders.slice(2)]}
        item={(f) => ruleItem(state, f)}
        leadWidth={RULE_LEAD}
        figureWidth={RULE_FIGURE}
        empty="No rules are written down yet."
      />
    </ListPage>
  );
}

/* A row's kind of rule, or null for a kind there isn't. */
const kindOf = (f: Followed): RuleKind | null => (f.kind === "rule" ? f.doc.kind : null);

/* The Kind filter: the kinds the rules showing have, by name, each saying what that kind of rule says on hover. */
function kindFilter(rules: Rule[]): ListFilter<Followed> {
  const kinds = new Map<string, RuleKind>();
  for (const r of rules) if (r.kind) kinds.set(r.kind.id, r.kind);
  const sorted = [...kinds.values()].sort((a, b) => a.name.localeCompare(b.name));
  return {
    id: "kind",
    label: "Kind",
    values: sorted.map((k) => k.id),
    name: (v) => {
      const k = kinds.get(v);
      return k ? (
        <Tooltip title={k.description} placement="right">
          <span>{k.name}</span>
        </Tooltip>
      ) : (
        v
      );
    },
    of: (f) => kindOf(f)?.id ?? "none",
  };
}

/* By kind of rule, then by name; one whose kind isn't one there is last. */
const KIND_ORDER: ListOrder<Followed, never> = {
  id: "kind",
  name: "Kind",
  note: "By kind of rule, then by name.",
  sort: (a, b) => {
    const ka = kindOf(a)?.name,
      kb = kindOf(b)?.name;
    if (ka !== kb) return ka === undefined ? 1 : kb === undefined ? -1 : ka.localeCompare(kb);
    return a.doc.name.localeCompare(b.doc.name);
  },
};
