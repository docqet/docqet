// docqet:implements capability:view-updates capability:publish-an-update capability:relate-an-update capability:group-updates-into-a-release
import { useRef, useState, type ReactNode } from "react";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Popover from "@mui/material/Popover";
import TextField from "@mui/material/TextField";
import { useFeedback } from "../../components/feedback/data";
import { DocRows, IconButtonTip, TypeIcon, When } from "../../components/feedback/parts";
import { entriesOf, titleOf, users, type Entry } from "../../components/feedback/pieces";
import { TieToDoc } from "../../components/feedback/TieToDoc";
import { ellipsisSx } from "../../components/indexParts";
import { Empty, Section, Stat, TrailRow, View } from "../../components/shell/layout";
import { SECTION_ICONS } from "../../components/shell/sectionIcons";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { useTakeBack, useUpdates } from "../../components/updates/data";
import {
  AskedFor,
  Draft,
  UpdateKindIcon,
  UpdateMedia,
  UpdateWords,
  UpdatesPending,
  answeredBy,
  kindName,
  mediaOf,
  useSaidAbout,
} from "../../components/updates/parts";
import { SaidLines } from "../../components/updates/UpdatePeek";
import { feedbackGroupHref, feedbackHref, navigate, releaseHref, sectionHref } from "../../routes";
import { deleteUpdate, editUpdate, listUpdates, type Release, type Update, type UpdateChange } from "../../services/docqet/updates";
import type { DocqetState } from "../../state";
import { PublishDialog } from "./PublishDialog";
import { WriteDialog } from "./WriteDialog";

/* An update's page, or that it isn't there. */
export default function UpdateView({ state, id }: { state: DocqetState; id: string }) {
  const { settled, all } = useUpdates();
  const update = all.find((u) => u.id === id);
  return (
    <View title={update?.title ?? "Update"}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.75 }}>
        <TrailRow>
          <Box component="a" href={sectionHref("updates")} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, "& svg": { fontSize: 14 } }}>
            {SECTION_ICONS.updates}
            Updates
          </Box>
          <StabilityMark level="prototype" feature="Updates" />
        </TrailRow>
        {update ? <Actions state={state} update={update} /> : null}
      </Box>
      {update ? <OneUpdate state={state} update={update} /> : settled ? <Empty>There&rsquo;s no such update.</Empty> : <UpdatesPending />}
    </View>
  );
}

/* What can be done with it: its words are changed in one dialog, and when users see it is chosen in another. */
function Actions({ state, update: u }: { state: DocqetState; update: Update }) {
  const { all: feedback } = useFeedback();
  const takeBack = useTakeBack();
  const [open, setOpen] = useState<"edit" | "publish" | null>(null);
  const close = () => setOpen(null);
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
      {u.publishedAt ? (
        <Button size="small" variant="outlined" onClick={() => takeBack.update(u.id, u.title)}>
          Take back
        </Button>
      ) : (
        <DeleteDraft update={u} />
      )}
      <Button size="small" variant="outlined" startIcon={<EditOutlinedIcon />} aria-haspopup="dialog" onClick={() => setOpen("edit")}>
        Edit
      </Button>
      {u.publishedAt ? null : (
        <Button size="small" variant="contained" aria-haspopup="dialog" onClick={() => setOpen("publish")}>
          Publish
        </Button>
      )}
      {open === "edit" ? <WriteDialog state={state} update={u} onClose={close} onSaved={close} /> : null}
      {open === "publish" && !u.publishedAt ? <PublishDialog update={u} answers={answeredBy(u, feedback)} onClose={close} /> : null}
    </Box>
  );
}

/* Deletes a draft for good, with its files, so it asks first. */
function DeleteDraft({ update: u }: { update: Update }) {
  const { product, save } = useUpdates();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const gone = await save(() => deleteUpdate(product, u.id), { done: { what: "Draft deleted", detail: u.title } });
    setBusy(false);
    setAnchor(null);
    if (gone) navigate(sectionHref("updates"), true);
  };
  return (
    <>
      <Button size="small" color="error" aria-haspopup="dialog" aria-expanded={Boolean(anchor)} onClick={(e) => setAnchor(e.currentTarget)}>
        Delete
      </Button>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { role: "dialog", "aria-label": "Delete this draft", sx: { mt: 0.75, p: 2, width: 320 } } }}
      >
        <Box component="h2" sx={{ m: 0, fontSize: 15, fontWeight: 650 }}>
          Delete this draft?
        </Box>
        <Box component="p" sx={{ mt: 0.75, fontSize: 13.5, color: "text.secondary" }}>
          What&rsquo;s written and what&rsquo;s attached go for good. You can&rsquo;t undo it.
        </Box>
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 2 }}>
          <Button size="small" autoFocus onClick={() => setAnchor(null)}>
            Keep it
          </Button>
          <Button size="small" variant="contained" color="error" disabled={busy} onClick={() => void run()}>
            Delete
          </Button>
        </Box>
      </Popover>
    </>
  );
}

/*
 * One update: what users see, then what they've said since. Beside it, how
 * it stands, and what only the team sees, each part changed where it's read.
 */
function OneUpdate({ state, update: u }: { state: DocqetState; update: Update }) {
  const { product, releases } = useUpdates();
  const said = useSaidAbout(u.id);
  const release = releases.find((r) => r.id === u.release);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 300px" }, gap: { xs: 3, md: 4 }, alignItems: "start" }}>
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, mb: 0.75, fontSize: 13, fontWeight: 600, color: "text.secondary" }}>
          <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
            <UpdateKindIcon kind={u.kind} />
            {kindName(u.kind)}
          </Box>
          {u.publishedAt ? null : <Draft />}
        </Box>
        <Box
          component="h1"
          sx={{ m: 0, fontSize: { xs: 24, sm: 28 }, fontWeight: "bold", lineHeight: 1.2, letterSpacing: "-0.025em", overflowWrap: "anywhere" }}
        >
          {u.title}
        </Box>
        {u.askedFor && u.answers.length ? (
          <Box sx={{ mt: 1.5 }}>
            <AskedFor />
          </Box>
        ) : null}
        {u.body ? (
          <Box sx={{ maxWidth: 680, mt: 1, fontSize: { xs: 17, sm: 20 }, lineHeight: 1.5 }}>
            <UpdateWords>{u.body}</UpdateWords>
          </Box>
        ) : null}
        {u.files.length ? (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, mt: 2.5 }}>
            <UpdateMedia media={mediaOf(product, u.files)} maxHeight={480} />
          </Box>
        ) : null}
        {said.length ? (
          <Box sx={{ mt: 4 }}>
            <Section title="Said since" count={said.length}>
              <SaidLines said={said} />
            </Section>
          </Box>
        ) : null}
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25, minWidth: 0 }}>
        <Standing update={u} release={release} />
        <TeamSees state={state} update={u} release={release} />
      </Box>
    </Box>
  );
}

/* Whether users can see it, and, for a draft, what it's waiting for. */
function Standing({ update: u, release }: { update: Update; release?: Release }) {
  const { product, act } = useUpdates();
  const by = u.publishedAt ? u.publishedBy : u.draftedBy;
  const waits = u.publishWhenLive ? "Publishes once it’s live" : release && !release.publishedAt ? `Goes out with ${release.name}` : "Only the team can see it";
  return (
    <Box>
      <Stat
        label={u.publishedAt ? "Published" : "Draft"}
        value={
          <Box component="span" sx={{ fontSize: 18, lineHeight: 1.35 }}>
            {u.publishedAt ? "Users can see it" : waits}
          </Box>
        }
        note={
          <>
            {u.publishedAt ? "Published" : "Drafted"} <When at={u.publishedAt ?? u.createdAt} />
            {by ? ` by ${by}` : ""}
          </>
        }
      />
      {u.publishWhenLive ? (
        <Button size="small" onClick={() => act(() => editUpdate(product, u.id, { publishWhenLive: false }))} sx={{ mt: 0.5 }}>
          Don&rsquo;t publish it by itself
        </Button>
      ) : null}
    </Box>
  );
}

const COMMIT = /^[0-9a-f]{7,64}$/;

/* The docs it's about, the feedback it answers, its release and its commits. Each is saved as it's changed. */
function TeamSees({ state, update: u, release }: { state: DocqetState; update: Update; release?: Release }) {
  const { product, releases, act } = useUpdates();
  const { on: takesFeedback, all: feedback } = useFeedback();
  /* One change at a time, each worked out from what the server has, so none undoes another or a teammate's. */
  const last = useRef<Promise<unknown>>(Promise.resolve());
  const change = (of: (now: Update) => UpdateChange) =>
    void act(() => {
      const sent = last.current.then(async () => {
        const now = (await listUpdates(product)).find((x) => x.id === u.id);
        if (now) await editUpdate(product, u.id, of(now));
      });
      last.current = sent.catch(() => {});
      return sent;
    });

  /* A piece it answers that has since joined a group is still an answer of its own. */
  const alone = feedback.filter((f) => f.group && u.answers.includes(f.id)).map((f): Entry => ({ id: f.id, group: null, items: [f] }));
  const entries = [...entriesOf(feedback.filter((f) => f.project === u.project || u.answers.includes(f.group?.id ?? f.id))), ...alone];
  const answered = entries.filter((e) => u.answers.includes(e.id));
  const joinable = releases.filter((r) => r.project === u.project && r.id !== u.release);
  return (
    <Box
      component="aside"
      aria-label="Only the team sees"
      sx={{ display: "flex", flexDirection: "column", gap: 1.75, p: 2, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px" }}
    >
      <Box component="h2" sx={{ m: 0, fontSize: 14, fontWeight: 700 }}>
        Only the team sees
      </Box>
      <Group
        name="About"
        add="Tie to a doc"
        adding={(done) => (
          <TieToDoc
            state={state}
            autoFocus
            tied={u.docs}
            onPick={(ref) => {
              change((now) => ({ docs: [...new Set([...now.docs, ref])] }));
              done();
            }}
          />
        )}
      >
        <DocRows
          state={state}
          docs={u.docs}
          after={(ref, name) => (
            <IconButtonTip label={`Untie ${name}`} onClick={() => change((now) => ({ docs: now.docs.filter((d) => d !== ref) }))}>
              <CloseRoundedIcon />
            </IconButtonTip>
          )}
        />
      </Group>
      {takesFeedback ? (
        <Group
          name="Answers"
          add="Add feedback it answers"
          adding={(done) => (
            <Find
              label="Find feedback it answers"
              none="No feedback matches"
              options={entries.filter((e) => !u.answers.includes(e.id)).map((e) => ({ id: e.id, name: nameOfEntry(e) }))}
              onPick={(id) => {
                change((now) => ({ answers: [...new Set([...now.answers, id])] }));
                done();
              }}
            />
          )}
        >
          {answered.length ? (
            answered.map((e) => (
              <Row
                key={e.id}
                icon={e.group ? <LayersOutlinedIcon sx={{ fontSize: 18, flex: "none", color: "primary.main" }} /> : <TypeIcon type={e.items[0].type} named />}
                href={e.group ? feedbackGroupHref(e.id) : feedbackHref(e.id)}
                name={e.group?.name ?? titleOf(e.items[0])}
                note={users(e.items)}
                remove={`Remove ${e.group?.name ?? titleOf(e.items[0])}`}
                onRemove={() => change((now) => ({ answers: now.answers.filter((a) => a !== e.id) }))}
              />
            ))
          ) : (
            <None>No feedback yet.</None>
          )}
          {u.answers.length ? (
            <FormControlLabel
              control={<Checkbox size="small" checked={u.askedFor} onChange={(e) => change(() => ({ askedFor: e.target.checked }))} />}
              label="Tell users people asked for this. Never who asked, how many, or what they said."
              sx={{ alignItems: "flex-start", mr: 0, "& .MuiFormControlLabel-label": { pt: 1, fontSize: 13 } }}
            />
          ) : null}
        </Group>
      ) : null}
      <Group
        name="Release"
        add={release ? "Move to another release" : "Add to a release"}
        adding={(done) => (
          <Find
            label="Find a release"
            none="There’s no other release"
            options={joinable.map((r) => ({ id: r.id, name: r.publishedAt ? r.name : `${r.name}, a draft` }))}
            onPick={(id) => {
              change(() => ({ release: id, publishWhenLive: false }));
              done();
            }}
          />
        )}
      >
        {release ? (
          <Row
            icon={<LayersOutlinedIcon sx={{ fontSize: 18, flex: "none", color: "primary.main" }} />}
            href={releaseHref(release.id)}
            name={release.name}
            remove={`Take out of ${release.name}`}
            onRemove={() => change(() => ({ release: "" }))}
          />
        ) : (
          <None>In no release.</None>
        )}
      </Group>
      <Group
        name="Commits"
        add="Add a commit"
        adding={(done) => (
          <AddCommit
            onAdd={(sha) => {
              change((now) => ({ commits: [...new Set([...now.commits, sha])] }));
              done();
            }}
          />
        )}
      >
        {u.commits.length ? (
          u.commits.map((sha) => (
            <Box key={sha} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Box component="span" sx={{ flex: 1, fontFamily: "fontFamilyMono", fontSize: 13 }}>
                {sha.slice(0, 10)}
              </Box>
              <IconButtonTip
                label={`Remove ${sha.slice(0, 10)}`}
                onClick={() =>
                  change((now) => {
                    const commits = now.commits.filter((c) => c !== sha);
                    /* With none left, nothing would say when it's live. */
                    return commits.length ? { commits } : { commits, publishWhenLive: false };
                  })
                }
              >
                <CloseRoundedIcon />
              </IconButtonTip>
            </Box>
          ))
        ) : (
          <None>None yet.</None>
        )}
      </Group>
    </Box>
  );
}

const nameOfEntry = (e: Entry) => (e.group ? `${e.group.name}, ${users(e.items).toLowerCase()}` : titleOf(e.items[0]));

/* One part of what the team sees, with a button by its name that opens a way to add to it. */
function Group({ name, add, adding, children }: { name: string; add: string; adding: (done: () => void) => ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<HTMLElement | null>(null);
  /* What was typed in goes, so the keyboard goes back to the button that opened it. */
  const done = () => {
    setOpen(false);
    group?.querySelector("button")?.focus();
  };
  return (
    <Box ref={setGroup} role="group" aria-label={name} sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Box component="h3" sx={{ m: 0, fontSize: 12.5, fontWeight: 650, color: "text.secondary" }}>
          {name}
        </Box>
        <IconButtonTip label={open ? "Cancel adding" : add} onClick={() => setOpen(!open)}>
          {open ? <CloseRoundedIcon /> : <AddRoundedIcon />}
        </IconButtonTip>
      </Box>
      {children}
      {open ? <Box sx={{ mt: 0.5 }}>{adding(done)}</Box> : null}
    </Box>
  );
}

function Row({
  icon,
  href,
  name,
  note,
  remove,
  onRemove,
}: {
  icon: ReactNode;
  href: string;
  name: string;
  note?: string;
  remove: string;
  onRemove: () => void;
}) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0, fontSize: 13.5 }}>
      {icon}
      <Box component="a" href={href} sx={[ellipsisSx, { flex: 1, color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }]}>
        {name}
      </Box>
      {note ? (
        <Box component="span" sx={{ flex: "none", fontSize: 12.5, color: "text.secondary" }}>
          {note}
        </Box>
      ) : null}
      <IconButtonTip label={remove} onClick={onRemove}>
        <CloseRoundedIcon />
      </IconButtonTip>
    </Box>
  );
}

function None({ children }: { children: ReactNode }) {
  return <Box sx={{ fontSize: 13, color: "text.secondary" }}>{children}</Box>;
}

/* Finds one thing by name, and picks it. */
function Find({ label, none, options, onPick }: { label: string; none: string; options: { id: string; name: string }[]; onPick: (id: string) => void }) {
  return (
    <Autocomplete
      size="small"
      openOnFocus
      value={null}
      options={options}
      getOptionLabel={(o) => o.name}
      getOptionKey={(o) => o.id}
      noOptionsText={none}
      onChange={(_e, o) => o && onPick(o.id)}
      renderInput={(params) => (
        <TextField
          {...params}
          autoFocus
          placeholder={label}
          slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": label } }}
        />
      )}
    />
  );
}

/* A commit that made the change, typed or pasted by its SHA. */
function AddCommit({ onAdd }: { onAdd: (sha: string) => void }) {
  const [typed, setTyped] = useState("");
  const sha = typed.trim().toLowerCase();
  const wrong = !!sha && !COMMIT.test(sha);
  return (
    <Box
      component="form"
      onSubmit={(e) => {
        e.preventDefault();
        if (COMMIT.test(sha)) onAdd(sha);
      }}
      sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}
    >
      <TextField
        autoFocus
        fullWidth
        size="small"
        label="A commit’s SHA"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        error={wrong}
        helperText={wrong ? "It’s at least 7 letters and digits, 0 to 9 and a to f." : undefined}
      />
      <Button type="submit" variant="outlined" disabled={!sha || wrong} sx={{ minHeight: 40 }}>
        Add
      </Button>
    </Box>
  );
}
