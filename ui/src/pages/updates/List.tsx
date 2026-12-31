// docqet:implements capability:view-updates capability:group-updates-into-a-release
import { useState } from "react";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Button from "@mui/material/Button";
import { When } from "../../components/feedback/parts";
import { FirstStat, ListPage } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { Empty, PageHeader, Stat, View } from "../../components/shell/layout";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { useUpdates } from "../../components/updates/data";
import { UpdatesPending, kindMix } from "../../components/updates/parts";
import { UpdatesListing } from "../../components/updates/UpdatesListing";
import { navigate, releaseHref, updateHref, type Route } from "../../routes";
import type { DocqetState } from "../../state";
import { ReleaseDialog } from "./ReleaseDialog";
import ReleaseView from "./ReleaseView";
import UpdateView from "./View";
import { WriteDialog } from "./WriteDialog";

/*
 * What users are told has changed, or the update or release the address names. A server
 * that keeps none says how to turn it on.
 */
export default function UpdatesPage({ state, route }: { state: DocqetState; route: Route }) {
  const { on, error } = useUpdates();
  if (on === null)
    return error ? (
      <View title="Updates">
        <PageHeader title="Updates" />
        <UpdatesPending />
      </View>
    ) : null;
  if (!on)
    return (
      <View title="Updates">
        <PageHeader title="Updates" />
        <Empty>
          This server doesn&rsquo;t keep updates. Start it with <code>FEATURE_UPDATES_ENABLED=true</code> to try them.
        </Empty>
      </View>
    );
  if (route.kind === "section" && route.piece && route.release) return <ReleaseView key={route.piece} state={state} id={route.piece} />;
  if (route.kind === "section" && route.piece) return <UpdateView key={route.piece} state={state} id={route.piece} />;
  return <UpdatesList state={state} />;
}

const DAY = 24 * 60 * 60 * 1000;

/*
 * Every update and release, newest first. Three cards lead it: what users
 * have been told lately, the draft that's waited longest, and how many
 * drafts there are to finish.
 */
function UpdatesList({ state }: { state: DocqetState }) {
  const { items } = useUpdates();
  const [now] = useState(Date.now);
  const [open, setOpen] = useState<"update" | "release" | null>(null);
  const close = () => setOpen(null);
  const lately = (items ?? []).filter((u) => u.publishedAt && now - Date.parse(u.publishedAt) < 30 * DAY);
  const drafts = (items ?? []).filter((u) => !u.publishedAt);
  const oldest = [...drafts].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))[0];
  const untied = drafts.filter((u) => !u.docs.length).length;
  return (
    <ListPage
      title="Updates"
      lede="What users have been told has changed, and what’s waiting to be told, newest first."
      marks={<StabilityMark level="prototype" feature="Updates" />}
      actions={
        <>
          <Button variant="outlined" size="small" startIcon={<LayersOutlinedIcon />} aria-haspopup="dialog" onClick={() => setOpen("release")}>
            Start a release
          </Button>
          <Button variant="contained" size="small" startIcon={<AddRoundedIcon />} aria-haspopup="dialog" onClick={() => setOpen("update")}>
            Write an update
          </Button>
          {open === "update" ? <WriteDialog state={state} onClose={close} onSaved={(id) => navigate(updateHref(id))} /> : null}
          {open === "release" ? <ReleaseDialog state={state} onClose={close} onSaved={(id) => navigate(releaseHref(id))} /> : null}
        </>
      }
      cards={[
        <Stat key="lately" label="Published in the last 30 days" value={items ? lately.length || "None" : "…"} note={kindMix(lately) || undefined} />,
        <FirstStat
          key="oldest"
          label="Waiting longest"
          name={oldest?.title ?? null}
          note={
            oldest ? (
              <>
                Drafted <When at={oldest.createdAt} />
              </>
            ) : undefined
          }
          href={oldest ? updateHref(oldest.id) : undefined}
          none={{ value: "Nothing", note: "There are no drafts" }}
          quiet
        />,
        <Stat
          key="drafts"
          label="To finish"
          value={drafts.length ? (drafts.length === 1 ? "1 draft" : `${drafts.length} drafts`) : "None"}
          note={drafts.length ? (untied ? `${untied} not about a doc yet` : "Each is about a doc") : "Everything written is published"}
          href={drafts.length ? listHref(undefined, { q: null, state: "draft", type: null, release: null, about: null, from: null }) : undefined}
        />,
      ]}
    >
      {items ? <UpdatesListing state={state} updates={items} /> : <UpdatesPending />}
    </ListPage>
  );
}
