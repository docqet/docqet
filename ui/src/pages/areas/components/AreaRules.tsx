// docqet:implements capability:see-which-features-keep-to-an-areas-rules
import Box from "@mui/material/Box";
import { RuleFeatures } from "../../../components/doc/RuleFeatures";
import { plural } from "../../../components/names";
import type { DocqetState, Feature, Rule } from "../../../state";

/*
 * The rules an area's features all keep to, and which of them do. A feature
 * with nothing started claims nothing, so it has no rows, and the line under
 * the list counts it.
 */
export function AreaRules({ state, rules, features }: { state: DocqetState; rules: Rule[]; features: Feature[] }) {
  const started = features.filter((f) => rules.some((r) => r.standings[`feature:${f.id}`]));
  const waiting = features.length - started.length;
  return (
    <>
      <RuleFeatures state={state} rules={rules} features={started} />
      {started.length && waiting ? (
        <Box component="p" sx={{ mt: 1.5, fontSize: 13, color: "text.secondary" }}>
          {plural(waiting, "feature isn’t", "features aren’t")} started, so nothing is claimed of {waiting === 1 ? "it" : "them"} yet.
        </Box>
      ) : null}
    </>
  );
}
