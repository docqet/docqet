// docqet:implements capability:view-updates capability:group-updates-into-a-release
import { useState } from "react";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import { When } from "../../components/feedback/parts";
import { FirstStat, ListPage } from "../../components/list/ListPage";
import { listHref } from "../../components/list/controls";
import { Empty, PageHeader, Stat, View } from "../../components/shell/layout";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { useUpdates } from "../../components/updates/data";
import { UpdatesPending, kindMix } from "../../components/updates/parts";
import { UpdatesListing } from "../../components/updates/UpdatesListing";
import { go, navigate, releaseHref, updateHref, type Route } from "../../routes";
import { startRelease } from "../../services/docqet/updates";
import { projectsChosen, type DocqetState } from "../../state";
import { ProjectChoice } from "./ProjectChoice";
import UpdateView from "./View";
import { WriteDialog } from "./WriteDialog";

/*
 * What users are told has changed, or the update the address names. A server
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
  const [writing, setWriting] = useState(false);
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
          <StartRelease state={state} />
          <Button variant="contained" size="small" startIcon={<AddRoundedIcon />} aria-haspopup="dialog" onClick={() => setWriting(true)}>
            Write an update
          </Button>
          {writing ? <WriteDialog state={state} onClose={() => setWriting(false)} onSaved={(id) => navigate(updateHref(id))} /> : null}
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

/* Starts a release, by naming it, then opens it. */
function StartRelease({ state }: { state: DocqetState }) {
  const { product, save } = useUpdates();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [project, setProject] = useState(projectsChosen(state)[0]?.id ?? "");
  const [name, setName] = useState("");
  const [intro, setIntro] = useState("");
  const start = async () => {
    let made = "";
    if (!(await save(async () => (made = (await startRelease(product, project, name, intro)).id)))) return;
    setAnchor(null);
    setName("");
    setIntro("");
    go(releaseHref(made));
  };
  return (
    <>
      <Button variant="outlined" size="small" startIcon={<LayersOutlinedIcon />} aria-haspopup="dialog" onClick={(e) => setAnchor(e.currentTarget)}>
        Start a release
      </Button>
      <Popover
        open={anchor !== null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { "aria-label": "Start a release", sx: { mt: 0.75, p: 1.75, width: 340 } } }}
      >
        <Box
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            void start();
          }}
          sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}
        >
          <ProjectChoice state={state} value={project} onChange={setProject} />
          <TextField
            autoFocus
            size="small"
            label="Its name"
            placeholder="Winter release"
            value={name}
            onChange={(e) => setName(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 80 } }}
          />
          <TextField
            size="small"
            label="A line about it, if you like"
            value={intro}
            onChange={(e) => setIntro(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 300 } }}
          />
          <Box component="p" sx={{ fontSize: 13, color: "text.secondary" }}>
            Users see it once you publish it, with every update you&rsquo;ve added to it.
          </Box>
          <Button type="submit" variant="contained" disabled={!name.trim() || !project}>
            Start it
          </Button>
        </Box>
      </Popover>
    </>
  );
}
