// docqet:implements capability:language
import type { Route } from "../../routes";
import { docHref } from "../../routes";
import { RULE_STANDING_LABELS } from "../../components/names";
import { STANDING_COLORS } from "../../components/standing/StandingMark";
import type { DocqetState } from "../../state";
import { byName } from "../../components/indexParts";
import { Listing } from "../../components/list/Listing";
import { CountStat, FirstStat, ListPage, SpreadStat } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { RULE_FIGURE, RULE_LEAD, followersOf, ruleItem, rulesNotHeldFirst, standingCounts, worstStanding, type Followed } from "../../components/doc/RuleList";

/*
 * The product's rules: the promises the software keeps, which the business
 * decided. A list, since each is read for what it promises, as every list
 * of rules is: those some capability doesn't hold yet first, each with why
 * it exists, how many follow it, its evidence, and how those that follow it
 * stand on it. Constraints, the rules that come from outside, are under
 * Problem.
 */
export default function RulesPage({ state }: { state: DocqetState; route: Route }) {
  const rows: Followed[] = state.rules.map((doc) => ({ kind: "rule", doc }));
  const worst = (f: Followed) => worstStanding(standingCounts(state, f)) ?? "none";
  const count = (v: string) => rows.filter((f) => worst(f) === v).length;
  const least = [...rows].sort((a, b) => standingCounts(state, b).gap - standingCounts(state, a).gap)[0];
  const leastCounts = least ? standingCounts(state, least) : null;
  const unfollowed = count("none");
  return (
    <ListPage
      title="Rules"
      lede="What must always be true, or never happen? The promises the software keeps, which the business decided, and whether what follows each holds to it. Those not held yet first."
      cards={[
        <SpreadStat
          key="spread"
          label="Rules"
          term="rule"
          value={rows.length}
          parts={[
            { key: "gap", name: "not held", n: count("gap"), color: STANDING_COLORS.gap, href: listHref(undefined, { standing: "gap" }) },
            { key: "trust", name: "held on trust", n: count("trust"), color: STANDING_COLORS.trust, href: listHref(undefined, { standing: "trust" }) },
            {
              key: "evidence",
              name: "held with evidence",
              n: count("evidence"),
              color: STANDING_COLORS.evidence,
              href: listHref(undefined, { standing: "evidence" }),
            },
            { key: "none", name: "followed by nothing", n: unfollowed, color: "text.disabled", href: listHref(undefined, { standing: "none" }) },
          ]}
          none="No rules written down yet"
        />,
        <FirstStat
          key="first"
          label="Least held"
          term="rule"
          name={least && leastCounts?.gap ? least.doc.name : null}
          note={leastCounts?.gap ? `Not held by ${leastCounts.gap} of ${followersOf(leastCounts)} following it` : undefined}
          href={least ? docHref("rule", least.doc.id) : undefined}
          none={{ value: "None", note: "Every rule is held wherever it's followed" }}
        />,
        <CountStat
          key="count"
          label="Followed by nothing"
          n={unfollowed}
          note={unfollowed === 1 ? "Rule no capability follows yet" : "Rules no capability follows yet"}
          none="A capability follows every rule"
          href={listHref(undefined, { standing: "none" })}
        />,
      ]}
    >
      <Listing
        rows={rows}
        rowKey={(f) => f.doc.id}
        href={(f) => docHref("rule", f.doc.id)}
        of={{ one: "rule", many: "rules" }}
        term="rule"
        search={(f) => `${f.doc.name} ${f.doc.id} ${f.doc.why ?? ""}`}
        filters={[
          {
            id: "standing",
            label: "Standing",
            values: ["gap", "trust", "evidence", "none"],
            name: (v) => (v === "none" ? "Followed by nothing" : RULE_STANDING_LABELS[v as keyof typeof RULE_STANDING_LABELS]),
            of: worst,
          },
        ]}
        orders={[
          { id: "standing", name: "Not held first", note: "Those some capability doesn't hold yet first, then by name.", sort: rulesNotHeldFirst(state) },
          { id: "name", name: "Name", note: "By name.", sort: (a, b) => byName(a.doc, b.doc) },
          {
            id: "followed",
            name: "Most followed",
            note: "Those the most capabilities follow first.",
            sort: (a, b) => followersOf(standingCounts(state, b)) - followersOf(standingCounts(state, a)) || byName(a.doc, b.doc),
          },
        ]}
        item={(f) => ruleItem(state, f)}
        leadWidth={RULE_LEAD}
        figureWidth={RULE_FIGURE}
        empty="No rules are written down yet."
      />
    </ListPage>
  );
}
