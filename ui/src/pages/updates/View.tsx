// docqet:implements capability:write-an-update capability:publish-an-update capability:relate-an-update capability:group-updates-into-a-release
import { useRef, useState, type ReactNode } from "react";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { useFeedback } from "../../components/feedback/data";
import { DocRows, IconButtonTip, When } from "../../components/feedback/parts";
import { entriesOf, titleOf, users } from "../../components/feedback/pieces";
import { TieToDoc } from "../../components/feedback/TieToDoc";
import { Empty, TrailRow, View } from "../../components/shell/layout";
import { SECTION_ICONS } from "../../components/shell/sectionIcons";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { useTakeBack, useUpdates } from "../../components/updates/data";
import { AsUsersSee, UPDATE_KIND_IDS, UpdateKindIcon, UpdatesPending, answeredBy, kindName, useSaidAbout } from "../../components/updates/parts";
import { PublishOrTakeBack, SaidLines } from "../../components/updates/UpdatePeek";
import { NEW_UPDATE, navigate, sectionHref, updateHref } from "../../routes";
import { MAX_OBJECT_BYTES } from "../../services/docqet/objects";
import {
  MAX_UPDATE_FILES,
  attachToUpdate,
  deleteUpdate,
  detachFromUpdate,
  draftUpdate,
  editUpdate,
  publishUpdate,
  type Update,
} from "../../services/docqet/updates";
import { projectsChosen, type DocqetState } from "../../state";
import { ProjectChoice } from "./ProjectChoice";

/* An update's page, where it's written, or that it isn't there. */
export default function UpdateView({ state, id }: { state: DocqetState; id: string }) {
  const { items, settled, all } = useUpdates();
  const update = all.find((u) => u.id === id);
  const writing = id === NEW_UPDATE;
  return (
    <View title={update?.title ?? (writing ? "Write an update" : "Update")}>
      <Box sx={{ mb: 1.25 }}>
        <TrailRow>
          <Box component="a" href={sectionHref("updates")} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, "& svg": { fontSize: 14 } }}>
            {SECTION_ICONS.updates}
            Updates
          </Box>
          <StabilityMark level="prototype" feature="Updates" />
        </TrailRow>
      </Box>
      {update || (writing && items) ? <Write state={state} update={update} /> : settled ? <Empty>There&rsquo;s no such update.</Empty> : <UpdatesPending />}
    </View>
  );
}

type Written = Pick<Update, "kind" | "title" | "body" | "docs" | "answers" | "askedFor" | "commits" | "publishWhenLive"> & { release: string };
const EMPTY: Written = { kind: "new", title: "", body: "", docs: [], answers: [], askedFor: false, commits: [], publishWhenLive: false, release: "" };
const writtenOf = (u: Update): Written => ({
  kind: u.kind,
  title: u.title,
  body: u.body,
  docs: u.docs,
  answers: u.answers,
  askedFor: u.askedFor,
  commits: u.commits,
  publishWhenLive: u.publishWhenLive,
  release: u.release ?? "",
});

/*
 * Writing an update: what users see, then what only the team does, beside
 * how users will read it. Nothing's sent until it's saved, except what's
 * attached, which saves it first.
 */
function Write({ state, update }: { state: DocqetState; update?: Update }) {
  const { product, releases, save } = useUpdates();
  const takeBack = useTakeBack();
  const { on: takesFeedback, all: feedback } = useFeedback();
  const [written, setForm] = useState<Written>(update ? writtenOf(update) : EMPTY);
  const [project, setProject] = useState(update?.project ?? projectsChosen(state)[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const set = (change: Partial<Written>) => setForm((now) => ({ ...now, ...change }));

  /* Once it's published, by a pipeline while this is open or by hand, there's nothing left to wait for. */
  const form = update?.publishedAt ? { ...written, publishWhenLive: false } : written;
  const dirty = JSON.stringify(form) !== JSON.stringify(update ? writtenOf(update) : EMPTY);
  const answers = answeredBy(form, feedback);
  const said = useSaidAbout(update?.id ?? NEW_UPDATE);
  const published = !!update?.publishedAt;
  const ready = !!form.title.trim() && !!project && !saving;

  /* Keeps what's written, then does the rest with the update it's kept as. A new one then has a page of its own. */
  const keep = async (then?: (id: string) => Promise<unknown>, shown = false) => {
    setSaving(true);
    let id = update?.id;
    const title = form.title.trim();
    const done = shown ? takeBack.updateShown(() => id!, title) : undefined;
    await save(
      async () => {
        const kept = id ? (dirty ? await editUpdate(product, id, form) : update!) : await draftUpdate(product, project, form);
        id = kept.id;
        setForm(writtenOf(kept));
        await then?.(kept.id);
        /* Taken back from the toast, it stays a draft until someone chooses again. */
        if (shown) set({ publishWhenLive: false });
      },
      { done },
    );
    setSaving(false);
    if (!update && id) navigate(updateHref(id));
  };

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 340px" }, gap: 3, alignItems: "start" }}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
        <Box component="h1" sx={{ m: 0, fontSize: { xs: 24, sm: 28 }, fontWeight: 650, lineHeight: 1.25, letterSpacing: "-0.025em" }}>
          {update ? "Edit an update" : "Write an update"}
        </Box>
        <Part title="What users see">
          {update ? null : <ProjectChoice state={state} value={project} onChange={setProject} />}
          <ToggleButtonGroup exclusive size="small" aria-label="Kind" value={form.kind} onChange={(_e, kind) => kind && set({ kind })}>
            {UPDATE_KIND_IDS.map((k) => (
              <ToggleButton key={k} value={k} sx={{ gap: 0.75, px: 2, textTransform: "none" }}>
                <UpdateKindIcon kind={k} />
                {kindName(k)}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <TextField
            label="Title"
            value={form.title}
            onChange={(e) => set({ title: e.target.value })}
            helperText={`What they can do now, in their words. ${form.title.length} of 80`}
            slotProps={{ htmlInput: { maxLength: 80 } }}
          />
          <TextField
            label="More, if it needs it"
            multiline
            minRows={4}
            value={form.body}
            onChange={(e) => set({ body: e.target.value })}
            helperText="Lists, **bold** and [links](https://example.com) work. A link to /check-out opens that page of the app."
            slotProps={{ htmlInput: { maxLength: 2000 } }}
          />
          <Attachments
            update={update}
            disabled={!ready}
            onAttach={(file, description) => {
              const attach = (id: string) => attachToUpdate(product, project, id, file, description);
              /* Users see a published one's words as they're saved, so attaching to it leaves any still being written unsaved. */
              return published ? save(() => attach(update!.id)) : keep(attach);
            }}
          />
        </Part>
        <Part title="Only the team sees">
          <Labelled name="About">
            <DocRows
              state={state}
              docs={form.docs}
              after={(ref, name) => (
                <IconButtonTip label={`Untie ${name}`} onClick={() => set({ docs: form.docs.filter((d) => d !== ref) })}>
                  <CloseRoundedIcon />
                </IconButtonTip>
              )}
            />
            <TieToDoc state={state} tied={form.docs} onPick={(ref) => set({ docs: [...form.docs, ref] })} />
          </Labelled>
          {takesFeedback ? (
            <Labelled name="Answers">
              <AnswersChoice project={update?.project ?? project} value={form.answers} onChange={(answers) => set({ answers })} />
              {form.answers.length ? (
                <FormControlLabel
                  control={<Checkbox size="small" checked={form.askedFor} onChange={(e) => set({ askedFor: e.target.checked })} />}
                  label="Tell users people asked for this. Never who asked, how many, or what they said."
                  sx={{ "& .MuiFormControlLabel-label": { fontSize: 13.5 } }}
                />
              ) : null}
            </Labelled>
          ) : null}
          <TextField
            select
            size="small"
            label="Release"
            value={form.release}
            onChange={(e) => set({ release: e.target.value, ...(e.target.value ? { publishWhenLive: false } : {}) })}
            helperText={form.release && !published ? "Publishing the release publishes this too." : undefined}
          >
            <MenuItem value="">In no release</MenuItem>
            {releases
              .filter((r) => r.project === (update?.project ?? project))
              .map((r) => (
                <MenuItem key={r.id} value={r.id}>
                  {r.name}
                  {r.publishedAt ? "" : ", a draft"}
                </MenuItem>
              ))}
          </TextField>
          <CommitsChoice value={form.commits} onChange={(commits) => set({ commits, ...(commits.length ? {} : { publishWhenLive: false }) })} />
          {published || form.release ? null : (
            <Box>
              <FormControlLabel
                disabled={!form.commits.length}
                control={<Checkbox size="small" checked={form.publishWhenLive} onChange={(e) => set({ publishWhenLive: e.target.checked })} />}
                label="Publish once it’s live"
                sx={{ "& .MuiFormControlLabel-label": { fontSize: 13.5 } }}
              />
              <Box component="p" sx={{ fontSize: 12.5, color: "text.secondary" }}>
                {form.commits.length
                  ? "When the pipeline that deploys the app says all its commits are live. An app whose pipeline doesn’t say so needs it published by hand."
                  : "Needs a commit, to know when it’s live."}
              </Box>
            </Box>
          )}
        </Part>
      </Box>
      <Box sx={{ position: { md: "sticky" }, top: 0, display: "flex", flexDirection: "column", gap: 1.5, minWidth: 0 }}>
        <Part title={published ? "Published" : update ? "Draft" : "Not saved yet"}>
          {update ? (
            <Box sx={{ fontSize: 13.5, color: "text.secondary" }}>
              {published ? "Users can see it. " : "Only the team can see it. "}
              {update.publishWhenLive ? "It publishes once it’s live. " : ""}
              {published ? "Published " : "Drafted "}
              <When at={update.publishedAt ?? update.createdAt} />
              {(published ? update.publishedBy : update.draftedBy) ? ` by ${published ? update.publishedBy : update.draftedBy}` : ""}.
            </Box>
          ) : null}
          <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 1 }}>
            {update && !published ? (
              <Button
                size="small"
                disabled={saving}
                onClick={async () => {
                  if (await save(() => deleteUpdate(product, update.id), { done: { what: "Draft deleted", detail: update.title } }))
                    navigate(sectionHref("updates"));
                }}
              >
                Delete
              </Button>
            ) : null}
            <Button size="small" variant={published ? "contained" : "outlined"} disabled={!ready || !dirty} onClick={() => keep()}>
              {published ? "Save for users" : "Save draft"}
            </Button>
            <PublishOrTakeBack
              published={published}
              answers={answers}
              disabled={!ready}
              onPublish={(close) => keep((id) => publishUpdate(product, id, close), true)}
              onTakeBack={() => {
                /* It stays a draft until someone chooses again. */
                set({ publishWhenLive: false });
                if (update) void takeBack.update(update.id, update.title);
              }}
            />
          </Box>
        </Part>
        <Part title="As users will read it">
          <AsUsersSee product={product} update={{ ...form, id: update?.id ?? "", files: update?.files ?? [] }} />
          <Box component="p" sx={{ pt: 1, fontSize: 12.5, color: "text.secondary", borderTop: 1, borderColor: "divider" }}>
            Each app has its own colors and words.
          </Box>
        </Part>
        {said.length ? (
          <Part title="Said since">
            <SaidLines said={said} />
          </Part>
        ) : null}
      </Box>
    </Box>
  );
}

/* What's attached, and a way to add to it: a file, then what it shows, for people who can't see it. */
function Attachments({ update, disabled, onAttach }: { update?: Update; disabled: boolean; onAttach: (file: File, description: string) => Promise<unknown> }) {
  const { product, save } = useUpdates();
  const pick = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const files = update?.files ?? [];
  const tooLarge = (file?.size ?? 0) > MAX_OBJECT_BYTES;
  return (
    <Labelled name="Attachments">
      {files.length ? (
        <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
          {files.map((f) => (
            <Box component="li" key={f.objectId} sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: 13.5 }}>
              <Box sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                <strong>{f.name}</strong>
                <Box sx={{ color: "text.secondary" }}>{f.description}</Box>
              </Box>
              <IconButtonTip label={`Remove ${f.name}`} onClick={() => save(() => detachFromUpdate(product, update!.id, f.objectId))}>
                <CloseRoundedIcon />
              </IconButtonTip>
            </Box>
          ))}
        </Box>
      ) : null}
      <input
        ref={pick}
        hidden
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm"
        onChange={(e) => {
          setFile(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
      {file ? (
        <>
          <TextField
            autoFocus
            size="small"
            label={`What ${file.name} shows`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            error={tooLarge}
            helperText={tooLarge ? "It’s over 10 MB, the most one can be." : "For people who can’t see it."}
            slotProps={{ htmlInput: { maxLength: 200 } }}
          />
          <Box sx={{ display: "flex", gap: 1 }}>
            <Button
              size="small"
              variant="outlined"
              disabled={disabled || tooLarge || !description.trim()}
              onClick={async () => {
                await onAttach(file, description);
                setFile(null);
                setDescription("");
              }}
            >
              Attach
            </Button>
            <Button size="small" onClick={() => setFile(null)}>
              Cancel
            </Button>
          </Box>
        </>
      ) : files.length < MAX_UPDATE_FILES ? (
        <Button
          size="small"
          variant="outlined"
          startIcon={<AttachFileRoundedIcon />}
          disabled={disabled}
          onClick={() => pick.current?.click()}
          sx={{ alignSelf: "flex-start" }}
        >
          Add an image or video
        </Button>
      ) : null}
      <Box component="p" sx={{ fontSize: 12.5, color: "text.secondary" }}>
        {update ? "" : "Attaching saves a draft first. "}Up to {MAX_UPDATE_FILES}, 10 MB each. Anyone using the app can see them, so show no real
        customer&rsquo;s details.
      </Box>
    </Labelled>
  );
}

/* The feedback it answers: pieces, or whole groups, by name. */
function AnswersChoice({ project, value, onChange }: { project: string; value: string[]; onChange: (ids: string[]) => void }) {
  const { all } = useFeedback();
  /* A piece it answers that has since joined a group is still a choice of its own. */
  const alone = all.filter((f) => f.group && value.includes(f.id)).map((f) => ({ id: f.id, group: null, items: [f] }));
  const options = [...entriesOf(all.filter((f) => f.project === project)), ...alone];
  return (
    <Autocomplete
      multiple
      size="small"
      options={options}
      value={options.filter((e) => value.includes(e.id))}
      isOptionEqualToValue={(a, b) => a.id === b.id}
      getOptionKey={(e) => e.id}
      getOptionLabel={(e) => (e.group ? `${e.group.name}, ${users(e.items).toLowerCase()}` : titleOf(e.items[0]))}
      noOptionsText="No feedback matches"
      onChange={(_e, chosen) => onChange(chosen.map((e) => e.id))}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder="Find feedback it answers"
          slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Feedback it answers" } }}
        />
      )}
    />
  );
}

const COMMIT = /^[0-9a-f]{7,64}$/;

/* The commits that made the change, each typed or pasted by its SHA. */
function CommitsChoice({ value, onChange }: { value: string[]; onChange: (commits: string[]) => void }) {
  const [typed, setTyped] = useState("");
  const wrong = !!typed.trim() && !COMMIT.test(typed.trim().toLowerCase());
  return (
    <Autocomplete
      multiple
      freeSolo
      size="small"
      options={[] as string[]}
      value={value}
      inputValue={typed}
      autoSelect
      onInputChange={(_e, text, reason) => {
        /* Not when it clears what was entered, so a mistyped one stays to be fixed. */
        if (reason === "input" || reason === "clear") setTyped(text);
      }}
      getOptionLabel={(sha) => sha.slice(0, 10)}
      onChange={(_e, chosen) => {
        const shas = chosen.map((c) => c.trim().toLowerCase());
        if (!shas.every((sha) => COMMIT.test(sha))) return;
        onChange([...new Set(shas)]);
        setTyped("");
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Commits"
          error={wrong}
          helperText={
            wrong ? "A commit’s SHA is at least 7 letters and digits, 0 to 9 and a to f." : "The commits that made the change, by SHA. Press Enter after each."
          }
        />
      )}
    />
  );
}

function Labelled({ name, children }: { name: string; children: ReactNode }) {
  return (
    <Box role="group" aria-label={name} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Box component="strong" sx={{ fontSize: 13.5, fontWeight: 600 }}>
        {name}
      </Box>
      {children}
    </Box>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box
      component="section"
      aria-label={title}
      sx={{ display: "flex", flexDirection: "column", gap: 2, p: 2, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px" }}
    >
      <Box component="h2" sx={{ m: 0, fontSize: 14, fontWeight: 700 }}>
        {title}
      </Box>
      {children}
    </Box>
  );
}
