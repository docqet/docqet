// docqet:implements capability:write-an-update
import { useEffect, useRef, useState, type FormEvent } from "react";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";
import { DialogBar } from "../../components/DialogBar";
import { IconButtonTip } from "../../components/feedback/parts";
import { useUpdates } from "../../components/updates/data";
import { AsUsersSee, UPDATE_KIND_IDS, UpdateKindIcon, kindName, mediaOf, type Media } from "../../components/updates/parts";
import { ApiError } from "../../services/docqet/client";
import { MAX_OBJECT_BYTES } from "../../services/docqet/objects";
import { MAX_UPDATE_FILES, attachToUpdate, detachFromUpdate, draftUpdate, editUpdate, type Update } from "../../services/docqet/updates";
import { projectName, projectsChosen, type DocqetState } from "../../state";
import { ProjectChoice } from "./ProjectChoice";

type Words = Pick<Update, "kind" | "title" | "body">;
const wordsOf = ({ kind, title, body }: Words): Words => ({ kind, title, body });
const EMPTY: Words = { kind: "new", title: "", body: "" };

/* A file that's been picked and isn't sent until everything's saved. */
type Picked = { file: File; src: string; description: string };

/*
 * Writes an update, or changes one: only what its users see, beside how
 * they'll see it. Everything else about it is on its page. Nothing's sent
 * until it's saved, files included, so closing it leaves things as they were.
 */
export function WriteDialog({
  state,
  update,
  onClose,
  onSaved,
}: {
  state: DocqetState;
  /* The one to change, or none to write one. */
  update?: Update;
  onClose: () => void;
  onSaved: (id: string) => void;
}) {
  const { product, save } = useUpdates();
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  /* As the server last kept it, so when a file fails, saving again does only what's left, and never drafts another. */
  const [now, setNow] = useState(update);
  const made = !update && !!now;
  const [words, setWords] = useState<Words>(update ? wordsOf(update) : EMPTY);
  const [project, setProject] = useState(update?.project ?? projectsChosen(state)[0]?.id ?? "");
  const [picked, setPicked] = useState<Picked[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const [sources] = useState(() => new Set<string>());
  useEffect(() => () => sources.forEach((src) => URL.revokeObjectURL(src)), [sources]);

  const set = (change: Partial<Words>) => setWords((w) => ({ ...w, ...change }));
  const published = !!update?.publishedAt;
  const files = (now?.files ?? []).filter((f) => !removed.includes(f.objectId));
  const reworded = JSON.stringify(words) !== JSON.stringify(now ? wordsOf(now) : EMPTY);
  const dirty = reworded || picked.length > 0 || removed.length > 0;
  const ready = !!words.title.trim() && !!project && picked.every((p) => p.description.trim() && p.file.size <= MAX_OBJECT_BYTES);
  const media: Media[] = [
    ...mediaOf(product, files),
    ...picked.map((p) => ({ id: p.src, src: p.src, description: p.description, video: p.file.type.startsWith("video/") })),
  ];

  const close = () => {
    if (saving) return;
    if (dirty) setLeaving(true);
    else leave();
  };
  /* A draft that was kept before something failed is there, so closing goes to it. */
  const leave = () => (made ? onSaved(now.id) : onClose());
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!ready || !(dirty || made) || saving) return;
    setLeaving(false);
    setSaving(true);
    let id = now?.id;
    const kept = await save(async (part) => {
      if (!id) {
        const drafted = await draftUpdate(product, project, words);
        id = drafted.id;
        setNow(drafted);
        part();
      } else if (reworded) {
        setNow(await editUpdate(product, id, words));
        part();
      }
      /* What's taken off goes first, so there's room for what's added. */
      for (const object of removed) {
        /* One that's gone already is as good as taken off. */
        await detachFromUpdate(product, id, object).catch((e: unknown) => {
          if (!(e instanceof ApiError && e.status === 404)) throw e;
        });
        setNow((n) => n && { ...n, files: n.files.filter((f) => f.objectId !== object) });
        setRemoved((r) => r.filter((o) => o !== object));
        part();
      }
      for (const p of picked) {
        setNow(await attachToUpdate(product, project, id, p.file, p.description.trim()));
        setPicked((ps) => ps.filter((x) => x.src !== p.src));
        part();
      }
    });
    setSaving(false);
    if (kept && id) onSaved(id);
  };

  const title = update ? "Edit this update" : "Write an update";
  return (
    <Dialog
      open
      onClose={close}
      fullScreen={phone}
      fullWidth
      maxWidth={false}
      slotProps={{ paper: { "aria-label": title, "aria-labelledby": undefined, sx: { maxWidth: { sm: 1000 } } } }}
    >
      <DialogBar title={title} onClose={close} />
      <Box component="form" onSubmit={submit} sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 392px" },
            alignItems: "start",
            gap: 3.5,
            p: 2.5,
          }}
        >
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.25, minWidth: 0 }}>
            {update || made ? null : <ProjectChoice state={state} value={project} onChange={setProject} />}
            <ToggleButtonGroup exclusive size="small" aria-label="Kind" value={words.kind} onChange={(_e, kind) => kind && set({ kind })}>
              {UPDATE_KIND_IDS.map((k) => (
                <ToggleButton key={k} value={k} sx={{ gap: 0.75, px: 2, textTransform: "none" }}>
                  <UpdateKindIcon kind={k} />
                  {kindName(k)}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <TextField
              autoFocus
              label="Title"
              value={words.title}
              onChange={(e) => set({ title: e.target.value })}
              helperText={`What they can do now, in their words. ${words.title.length} of 80`}
              slotProps={{ htmlInput: { maxLength: 80 } }}
            />
            <TextField
              label="More, if it needs it"
              multiline
              minRows={4}
              value={words.body}
              onChange={(e) => set({ body: e.target.value })}
              helperText="Lists, **bold** and [links](https://example.com) work. A link to /check-out opens that page of the app."
              slotProps={{ htmlInput: { maxLength: 2000 } }}
            />
            <Box role="group" aria-label="Attachments" sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <Box component="strong" sx={{ fontSize: 13.5, fontWeight: 600 }}>
                Attachments
              </Box>
              {files.map((f) => (
                <Box key={f.objectId} sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: 13.5 }}>
                  <Box sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                    <strong>{f.name}</strong>
                    <Box sx={{ color: "text.secondary" }}>{f.description}</Box>
                  </Box>
                  <IconButtonTip label={`Remove ${f.name}`} onClick={() => setRemoved((r) => [...r, f.objectId])}>
                    <CloseRoundedIcon />
                  </IconButtonTip>
                </Box>
              ))}
              {picked.map((p) => {
                const tooLarge = p.file.size > MAX_OBJECT_BYTES;
                return (
                  <Box key={p.src} sx={{ display: "flex", alignItems: "flex-start", gap: 1, mt: 0.75 }}>
                    <TextField
                      autoFocus
                      fullWidth
                      size="small"
                      label={`What ${p.file.name} shows`}
                      value={p.description}
                      onChange={(e) => {
                        const description = e.target.value;
                        setPicked((ps) => ps.map((x) => (x.src === p.src ? { ...x, description } : x)));
                      }}
                      error={tooLarge}
                      helperText={tooLarge ? "It’s over 10 MB, the most one can be. Remove it to save." : "Needed to save, for people who can’t see it."}
                      slotProps={{ htmlInput: { maxLength: 200 } }}
                    />
                    <Box sx={{ pt: 0.875 }}>
                      <IconButtonTip label={`Remove ${p.file.name}`} onClick={() => setPicked((ps) => ps.filter((x) => x.src !== p.src))}>
                        <CloseRoundedIcon />
                      </IconButtonTip>
                    </Box>
                  </Box>
                );
              })}
              <input
                ref={pick}
                hidden
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  const src = URL.createObjectURL(file);
                  sources.add(src);
                  setPicked((ps) => [...ps, { file, src, description: "" }]);
                }}
              />
              {files.length + picked.length < MAX_UPDATE_FILES ? (
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<AttachFileRoundedIcon />}
                  onClick={() => pick.current?.click()}
                  sx={{ alignSelf: "flex-start" }}
                >
                  Add an image or video
                </Button>
              ) : null}
              <Box component="p" sx={{ fontSize: 12.5, color: "text.secondary" }}>
                Up to {MAX_UPDATE_FILES}, 10 MB each. Anyone using the app can see them, so show no real customer&rsquo;s details.
              </Box>
            </Box>
          </Box>
          <Preview app={projectName(state, project)} update={{ ...words, askedFor: now?.askedFor ?? false, answers: now?.answers ?? [] }} media={media} />
        </Box>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: 1,
            px: 2.5,
            py: 1.5,
            borderTop: 1,
            borderColor: "divider",
          }}
        >
          <Box role="status" sx={{ flex: 1, minWidth: 200, fontSize: 13, color: "text.secondary" }}>
            {leaving
              ? made
                ? "The draft is saved, but not what you’ve changed since. Close it anyway?"
                : "You haven’t saved this. Close it anyway?"
              : published
                ? "Users see your changes as soon as you save."
                : "Only the team sees it until you publish it."}
          </Box>
          {leaving ? (
            <>
              {/* First, where Cancel was, so a second click on it doesn't discard anything. */}
              <Button key="keep" size="small" variant="contained" autoFocus onClick={() => setLeaving(false)}>
                Keep writing
              </Button>
              <Button key="discard" size="small" color="error" onClick={leave}>
                Discard changes
              </Button>
            </>
          ) : (
            <>
              <Button key="cancel" size="small" disabled={saving} onClick={close}>
                Cancel
              </Button>
              <Button key="save" type="submit" size="small" variant="contained" loading={saving} disabled={!ready || !(dirty || made)}>
                {published ? "Save for users" : "Save draft"}
              </Button>
            </>
          )}
        </Box>
      </Box>
    </Dialog>
  );
}

/*
 * The update in What's new, drawn as `@docqet/react` draws its panel until an
 * app gives it a theme, so always in light colors.
 */
function Preview({ app, update, media }: { app: string; update: Parameters<typeof AsUsersSee>[0]["update"]; media: Media[] }) {
  return (
    <Box component="section" aria-label="As users will see it" sx={{ minWidth: 0 }}>
      <Box component="h2" sx={{ m: 0, fontSize: 13, fontWeight: 600 }}>
        As users will see it
      </Box>
      <Box component="p" sx={{ mt: 0.25, mb: 1.25, fontSize: 13, color: "text.secondary" }}>
        The theme may look different in your app. Each project sets its own colors, fonts and wording.
      </Box>
      <Box
        className="light"
        sx={{
          overflow: "hidden",
          color: "text.primary",
          bgcolor: "background.paper",
          border: 1,
          borderColor: "divider",
          borderRadius: "16px",
          boxShadow: 8,
        }}
      >
        <Box sx={{ px: 2.25, pt: 2, pb: 1.5, borderBottom: 1, borderColor: "divider" }}>
          <Box sx={{ fontSize: 12.5, lineHeight: 1.3, color: "text.secondary" }}>{app}</Box>
          <Box sx={{ fontSize: 17, fontWeight: 650, lineHeight: 1.3, letterSpacing: "-0.015em" }}>What&rsquo;s new</Box>
        </Box>
        <Box sx={{ px: 2, pt: 1.5, pb: 2.25, bgcolor: "background.default" }}>
          <Box sx={{ mb: 1, fontSize: 15, fontWeight: 650 }}>Today</Box>
          <Box sx={{ p: 1.75, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "12px" }}>
            <AsUsersSee update={update} media={media} />
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
