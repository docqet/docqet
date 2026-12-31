// docqet:implements capability:view-feedback
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { useFeedback } from "../../components/feedback/data";
import { FeedbackListing, FeedbackPending } from "../../components/feedback/FeedbackListing";
import { TypeIcon, typeOf } from "../../components/feedback/parts";
import { TYPE_IDS, mix, reach, titleOf, users } from "../../components/feedback/pieces";
import { FirstStat, ListPage } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { Empty, PageHeader, Stat, View } from "../../components/shell/layout";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { feedbackGroupHref, feedbackHref, type Route } from "../../routes";
import type { DocqetState } from "../../state";
import FeedbackView from "./View";

/*
 * What users say, or the piece of it the address names. A server that takes
 * none says how to turn it on, since the address can be opened either way.
 */
export default function FeedbackPage({ state, route }: { state: DocqetState; route: Route }) {
  const { on, error } = useFeedback();
  if (on === null)
    return error ? (
      <View title="Feedback">
        <PageHeader title="Feedback" />
        <FeedbackPending />
      </View>
    ) : null;
  if (!on)
    return (
      <View title="Feedback">
        <PageHeader title="Feedback" />
        <Empty>
          This server doesn&rsquo;t take feedback. Start it with <code>FEATURE_FEEDBACK_ENABLED=true</code> to try it.
        </Empty>
      </View>
    );
  if (route.kind === "section" && route.piece) return <FeedbackView key={route.piece} state={state} id={route.piece} />;
  return <FeedbackList state={state} />;
}

/*
 * Everything users and the team say, newest first. Three cards lead it: how much is open,
 * by type; what the most users say; and what nobody has sorted yet, by type
 * and by what it's about, each opening that filter.
 */
function FeedbackList({ state }: { state: DocqetState }) {
  const { items, entries } = useFeedback();
  const open = (items ?? []).filter((f) => !f.closed);
  const most = entries.filter((e) => reach(e.items) && e.items.some((f) => !f.closed)).sort((a, b) => reach(b.items) - reach(a.items))[0];
  const untyped = open.filter((f) => !f.type).length;
  const untied = open.filter((f) => !f.docs.length).length;
  const only = (changes: Record<string, string>) =>
    listHref(undefined, { q: null, state: null, type: null, about: null, from: null, by: null, with: null, ...changes });
  return (
    <ListPage
      title="Feedback"
      lede="What users and the team say, in their own words, newest first. Group what’s about the same thing to see how many users mean it."
      marks={<StabilityMark level="prototype" feature="Feedback" />}
      cards={[
        <Stat
          key="open"
          label="Open"
          value={items ? open.length || "None" : "…"}
          note={
            open.length ? (
              <Box component="span" sx={{ display: "flex", flexWrap: "wrap", gap: "4px 14px" }}>
                {TYPE_IDS.map((t) => ({ t, n: open.filter((f) => f.type === t).length }))
                  .filter(({ n }) => n)
                  .map(({ t, n }) => (
                    <Tooltip key={t ?? "none"} title={typeOf(t).name}>
                      <Box
                        component="a"
                        href={only({ type: t ?? "none" })}
                        aria-label={`${typeOf(t).name}: ${n}`}
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 0.625,
                          color: "inherit",
                          textDecoration: "none",
                          "&:hover": { color: "text.primary" },
                        }}
                      >
                        <TypeIcon type={t} size={15} />
                        {n}
                      </Box>
                    </Tooltip>
                  ))}
              </Box>
            ) : items ? (
              "Nothing’s waiting"
            ) : null
          }
        />,
        <FirstStat
          key="most"
          label="Said by the most users"
          name={most ? (most.group?.name ?? titleOf(most.items[0])) : null}
          note={most ? `${users(most.items)}, ${mix(most.items)}` : undefined}
          href={most ? (most.group ? feedbackGroupHref(most.id) : feedbackHref(most.id)) : undefined}
          none={{ value: "Nothing", note: "Nothing users said is open" }}
          quiet
        />,
        untyped || untied ? (
          <Stat
            key="sort"
            label="To sort"
            value={
              <Box component="span" sx={{ display: "flex", flexDirection: "column", gap: 0.25, fontSize: 14, fontWeight: 400, letterSpacing: 0 }}>
                {untyped ? <SortLink n={untyped} what="with no type" href={only({ type: "none" })} /> : null}
                {untied ? <SortLink n={untied} what="not about a doc yet" href={only({ about: "none" })} /> : null}
              </Box>
            }
          />
        ) : (
          <Stat key="sort" label="To sort" value="None" note="Everything open has a type and a doc it’s about" />
        ),
      ]}
    >
      {items ? <FeedbackListing state={state} entries={entries} sorting /> : <FeedbackPending />}
    </ListPage>
  );
}

function SortLink({ n, what, href }: { n: number; what: string; href: string }) {
  return (
    <Box component="a" href={href} sx={{ color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }}>
      <strong>{n}</strong> {what}
    </Box>
  );
}
