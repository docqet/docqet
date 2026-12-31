// docqet:implements capability:view-updates capability:group-updates-into-a-release
import { useState, type ReactNode } from "react";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { useFeedback } from "../../components/feedback/data";
import { DocRows, IconButtonTip, When } from "../../components/feedback/parts";
import { Excerpt } from "../../components/markdown/Markdown";
import { Empty, Section, Stat } from "../../components/shell/layout";
import { useUpdates } from "../../components/updates/data";
import { Draft, UpdateKindIcon, UpdatesPending, answeredBy, kindMix, updatesCount } from "../../components/updates/parts";
import { ReleaseButtons } from "../../components/updates/ReleaseButtons";
import { SaidLines } from "../../components/updates/UpdatePeek";
import { UpdateMeta } from "../../components/updates/UpdatesListing";
import { updateHref } from "../../routes";
import { deleteRelease, editUpdate, type Release, type Update } from "../../services/docqet/updates";
import type { DocqetState } from "../../state";
import { AnswerRow, DeleteDraft, None, TeamCard, UpdatesPage, entriesAnswered } from "./pieces";
import { ReleaseDialog } from "./ReleaseDialog";

/*
 * A release's page, or that it isn't there: the updates in it, and what
 * users have said of them since. What it's about and what it answers are
 * worked out from its updates, so they're changed on theirs.
 */
export default function ReleaseView({ state, id }: { state: DocqetState; id: string }) {
  const { product, settled, all, releases, save } = useUpdates();
  const { all: feedback } = useFeedback();
  const [editing, setEditing] = useState(false);
  const release = releases.find((r) => r.id === id);
  const updates = all.filter((u) => u.release === id);
  const edit = () => setEditing(true);
  const done = () => setEditing(false);
  return (
    <UpdatesPage
      title={release?.name ?? "Release"}
      actions={
        release ? (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {release.publishedAt ? null : (
              <DeleteDraft
                what="release"
                loses="Its updates stay, in no release."
                onDelete={() => save(() => deleteRelease(product, id), { done: { what: "Release deleted", detail: release.name } })}
              />
            )}
            <ReleaseButtons release={release} updates={updates} answers={answeredBy({ answers: updates.flatMap((u) => u.answers) }, feedback)}>
              <Button size="small" variant="outlined" startIcon={<EditOutlinedIcon />} aria-haspopup="dialog" onClick={edit}>
                Edit
              </Button>
            </ReleaseButtons>
            {editing ? <ReleaseDialog state={state} release={release} onClose={done} onSaved={done} /> : null}
          </Box>
        ) : null
      }
    >
      {release ? (
        <OneRelease state={state} release={release} updates={updates} onAdd={edit} />
      ) : settled ? (
        <Empty>There&rsquo;s no such release.</Empty>
      ) : (
        <UpdatesPending />
      )}
    </UpdatesPage>
  );
}

function OneRelease({ state, release: r, updates, onAdd }: { state: DocqetState; release: Release; updates: Update[]; onAdd: () => void }) {
  const { product, act } = useUpdates();
  const { on: takesFeedback, all: feedback } = useFeedback();
  const said = feedback.filter((f) => updates.some((u) => u.id === f.update));
  const docs = [...new Set(updates.flatMap((u) => u.docs))];
  const answered = entriesAnswered(
    updates.flatMap((u) => u.answers),
    feedback,
  );
  const drafts = updates.filter((u) => !u.publishedAt).length;
  /* Users aren't shown a published release while nothing in it is out. */
  const seen = !!r.publishedAt && drafts < updates.length;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 300px" }, gap: { xs: 3, md: 4 }, alignItems: "start" }}>
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.25 }}>
          <LayersOutlinedIcon sx={{ fontSize: 26, color: "primary.main" }} />
          <Box
            component="h1"
            sx={{ m: 0, minWidth: 0, fontSize: { xs: 24, sm: 28 }, fontWeight: "bold", lineHeight: 1.2, letterSpacing: "-0.025em", overflowWrap: "anywhere" }}
          >
            {r.name}
          </Box>
          {r.publishedAt ? null : <Draft />}
        </Box>
        {r.intro ? (
          <Box component="p" sx={{ maxWidth: 680, mt: 1.25, fontSize: { xs: 17, sm: 20 }, lineHeight: 1.5, overflowWrap: "anywhere" }}>
            {r.intro}
          </Box>
        ) : null}
        <Box sx={{ mt: 3.25 }}>
          <Section
            title="Updates"
            count={updates.length}
            note={kindMix(updates) || undefined}
            aside={
              <Button size="small" variant="outlined" startIcon={<AddRoundedIcon />} aria-haspopup="dialog" onClick={onAdd}>
                Add updates
              </Button>
            }
          >
            {updates.length ? (
              <Box component="ul">
                {updates.map((u) => (
                  <Box component="li" key={u.id} sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, py: 1.75, borderTop: 1, borderColor: "divider" }}>
                    <Box component="span" sx={{ display: "inline-flex", pt: "3px" }}>
                      <UpdateKindIcon kind={u.kind} />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px" }}>
                        <Box
                          component="a"
                          href={updateHref(u.id)}
                          sx={{
                            minWidth: 0,
                            fontSize: 15,
                            fontWeight: 550,
                            overflowWrap: "anywhere",
                            color: "text.primary",
                            textDecoration: "none",
                            "&:hover": { color: "primary.main" },
                          }}
                        >
                          {u.title}
                        </Box>
                        {u.publishedAt ? null : <Draft />}
                      </Box>
                      {u.body ? (
                        <Box sx={{ mt: 0.25, fontSize: 13.5, color: "text.secondary" }}>
                          <Excerpt text={u.body} lines={1} />
                        </Box>
                      ) : null}
                      <Box sx={{ mt: 0.5, fontSize: 13 }}>
                        <UpdateMeta state={state} update={u} />
                      </Box>
                    </Box>
                    <IconButtonTip label={`Take ${u.title} out of the release`} onClick={() => act(() => editUpdate(product, u.id, { release: "" }))}>
                      <CloseRoundedIcon />
                    </IconButtonTip>
                  </Box>
                ))}
              </Box>
            ) : (
              <Empty>Nothing&rsquo;s in it yet. Users see it once an update in it is published.</Empty>
            )}
          </Section>
        </Box>
        {said.length ? (
          <Section title="Said since" count={said.length}>
            <SaidLines said={said} of={(f) => `On ${updates.find((u) => u.id === f.update)?.title}`} />
          </Section>
        ) : null}
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 1.25, minWidth: 0 }}>
        <Stat
          label={r.publishedAt ? "Published" : "Draft"}
          value={
            <Box component="span" sx={{ fontSize: 18, lineHeight: 1.35 }}>
              {seen ? "Users can see it" : "Only the team can see it"}
            </Box>
          }
          note={
            <>
              {r.publishedAt ? "Published" : "Started"} <When at={r.publishedAt ?? r.createdAt} />
              {r.publishedAt && drafts ? (
                <Box component="span" sx={{ display: "block", mt: 1, pt: 1, fontSize: 13, color: "warning.main", borderTop: 1, borderColor: "divider" }}>
                  {updatesCount(drafts)} in it {drafts === 1 ? "isn’t" : "aren’t"} out yet.
                </Box>
              ) : null}
            </>
          }
        />
        {updates.length ? (
          <TeamCard note="From the updates in it. Change it on theirs.">
            <Part name="About">
              <DocRows
                state={state}
                docs={docs}
                after={(ref) => (
                  <Box component="span" sx={{ flex: "none", fontSize: 12.5, color: "text.secondary" }}>
                    {updatesCount(updates.filter((u) => u.docs.includes(ref)).length)}
                  </Box>
                )}
              />
            </Part>
            {takesFeedback ? (
              <Part name="Answers">{answered.length ? answered.map((e) => <AnswerRow key={e.id} entry={e} />) : <None>No feedback yet.</None>}</Part>
            ) : null}
          </TeamCard>
        ) : null}
      </Box>
    </Box>
  );
}

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <Box role="group" aria-label={name} sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      <Box component="h3" sx={{ m: 0, fontSize: 12.5, fontWeight: 650, color: "text.secondary" }}>
        {name}
      </Box>
      {children}
    </Box>
  );
}
