// docqet:implements capability:group-updates-into-a-release
import { useState } from "react";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import TextField from "@mui/material/TextField";
import { useUpdates } from "../../components/updates/data";
import { Draft, UpdateKindIcon } from "../../components/updates/parts";
import { editRelease, editUpdate, startRelease, type Release, type Update } from "../../services/docqet/updates";
import { projectName, projectsChosen, type DocqetState } from "../../state";
import { EditorDialog, InWhatsNew } from "./EditorDialog";
import { ProjectChoice } from "./ProjectChoice";

/* How many of a release's updates its card in What's new names, as `@docqet/react` does. */
const NAMED = 6;

/*
 * Starts a release, or changes one: its name, a line about it and what's in
 * it. An update is in one release at most, so those in another aren't
 * offered, and ones users can see already only when they're asked for.
 */
export function ReleaseDialog({
  state,
  release,
  onClose,
  onSaved,
}: {
  state: DocqetState;
  /* The one to change, or none to start one. */
  release?: Release;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const { product, all, save } = useUpdates();
  /* As the server last kept it, so when an update can't be added, saving again never starts another. */
  const [now, setNow] = useState(release);
  const made = !release && !!now;
  const [project, setProject] = useState(release?.project ?? projectsChosen(state)[0]?.id ?? "");
  const [name, setName] = useState(release?.name ?? "");
  const [intro, setIntro] = useState(release?.intro ?? "");
  /* What was in it when this opened, which stays on offer. */
  const [before] = useState(() => (release ? all.filter((u) => u.release === release.id).map((u) => u.id) : []));
  /* What of this the server has kept in it. Only what's changed from that is sent, so what a teammate adds meanwhile stays. */
  const [kept, setKept] = useState(before);
  const [chosen, setChosen] = useState(before);
  const [showOut, setShowOut] = useState(false);
  const [saving, setSaving] = useState(false);

  const added = chosen.filter((id) => !kept.includes(id));
  const removed = kept.filter((id) => !chosen.includes(id));
  const changed = {
    ...(name.trim() !== (now?.name ?? "") && { name: name.trim() }),
    ...(intro.trim() !== (now?.intro ?? "") && { intro: intro.trim() }),
  };
  const renamed = Object.keys(changed).length > 0;
  const offered = all.filter((u) => u.project === project && (!u.release || u.release === now?.id || before.includes(u.id)));
  const first = offered.filter((u) => !u.publishedAt || before.includes(u.id));
  const out = offered.filter((u) => !first.includes(u));
  const inIt = offered.filter((u) => chosen.includes(u.id));

  const submit = async () => {
    setSaving(true);
    let id = now?.id;
    const done = await save(async (part) => {
      if (!id) {
        const started = await startRelease(product, project, name.trim(), intro.trim());
        id = started.id;
        setNow(started);
        part();
      } else if (renamed) {
        setNow(await editRelease(product, id, changed));
        part();
      }
      for (const u of removed) {
        await editUpdate(product, u, { release: "" });
        setKept((ids) => ids.filter((x) => x !== u));
        part();
      }
      for (const u of added) {
        await editUpdate(product, u, { release: id });
        setKept((ids) => [...ids, u]);
        part();
      }
    });
    setSaving(false);
    if (done && id) onSaved(id);
  };

  const choice = (u: Update) => (
    <Box
      component="label"
      key={u.id}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        minHeight: 40,
        pl: 0.5,
        pr: 1.5,
        cursor: "pointer",
        "& + &": { borderTop: 1, borderColor: "divider" },
      }}
    >
      <Checkbox
        size="small"
        checked={chosen.includes(u.id)}
        onChange={(e) => setChosen((ids) => (e.target.checked ? [...ids, u.id] : ids.filter((x) => x !== u.id)))}
      />
      <UpdateKindIcon kind={u.kind} />
      <Box component="span" sx={{ flex: 1, minWidth: 0, fontSize: 14, overflowWrap: "anywhere" }}>
        {u.title}
      </Box>
      {u.publishedAt ? null : <Draft />}
    </Box>
  );
  return (
    <EditorDialog
      title={release ? "Edit this release" : "Start a release"}
      note={
        release?.publishedAt
          ? "Users see your changes as soon as you save. A draft you add stays one until you publish it."
          : "Only the team sees it until you publish it."
      }
      save={release ? "Save" : "Start it"}
      dirty={added.length > 0 || removed.length > 0 || renamed}
      ready={!!name.trim() && !!project}
      made={made}
      saving={saving}
      onSubmit={submit}
      onLeave={() => (made ? onSaved(now.id) : onClose())}
      preview={
        <InWhatsNew app={projectName(state, project)}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 1.75, py: 1.5, bgcolor: "surface.accentSoft" }}>
            <LayersOutlinedIcon sx={{ fontSize: 20, flex: "none", color: "primary.main" }} />
            <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
              <Box component="strong" sx={{ display: "block", fontSize: 15.5, fontWeight: 650, lineHeight: 1.35 }}>
                {name.trim() || "Its name"}
              </Box>
              {intro.trim() ? <Box sx={{ fontSize: 14 }}>{intro}</Box> : null}
            </Box>
          </Box>
          <Box component="ul" sx={{ px: 1.75, pt: 1, pb: 1.25, fontSize: 14 }}>
            {inIt.slice(0, NAMED).map((u) => (
              <Box component="li" key={u.id} sx={{ display: "flex", alignItems: "center", gap: 1.25, minHeight: 34 }}>
                <UpdateKindIcon kind={u.kind} />
                <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  {u.title}
                </Box>
              </Box>
            ))}
            {inIt.length > NAMED ? (
              <Box component="li" sx={{ color: "text.secondary" }}>
                And {inIt.length - NAMED} more
              </Box>
            ) : null}
            {inIt.length ? null : (
              <Box component="li" sx={{ color: "text.secondary" }}>
                Nothing&rsquo;s in it yet
              </Box>
            )}
          </Box>
        </InWhatsNew>
      }
    >
      {release || made ? null : (
        <ProjectChoice
          state={state}
          value={project}
          onChange={(p) => {
            setProject(p);
            setChosen([]);
          }}
        />
      )}
      <TextField
        autoFocus
        label="Its name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        helperText="Such as 4.12, or Winter release."
        slotProps={{ htmlInput: { maxLength: 80 } }}
      />
      <TextField label="A line about it, if you like" value={intro} onChange={(e) => setIntro(e.target.value)} slotProps={{ htmlInput: { maxLength: 300 } }} />
      <Box role="group" aria-label="Updates in it" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
          <Box component="strong" sx={{ fontSize: 13.5, fontWeight: 600 }}>
            Updates in it
          </Box>
          <Box component="span" sx={{ fontSize: 13, color: "text.secondary" }}>
            {inIt.length} chosen
          </Box>
        </Box>
        {first.length || showOut ? (
          <Box sx={{ border: 1, borderColor: "surface.borderStrong", borderRadius: "8px" }}>{[...first, ...(showOut ? out : [])].map(choice)}</Box>
        ) : (
          <Box sx={{ fontSize: 13, color: "text.secondary" }}>There are no drafts to put in it.</Box>
        )}
        {out.length && !showOut ? (
          <Button size="small" onClick={() => setShowOut(true)} sx={{ alignSelf: "flex-start" }}>
            Show {out.length} already published
          </Button>
        ) : null}
        <Box component="p" sx={{ fontSize: 12.5, color: "text.secondary" }}>
          An update is in one release at most, so ones in another aren&rsquo;t here.
          {inIt.some((u) => u.publishWhenLive) ? " One set to publish once it’s live goes out with the release instead." : ""}
        </Box>
      </Box>
    </EditorDialog>
  );
}
