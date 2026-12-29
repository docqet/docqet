// docqet:implements capability:view-updates
import { useState, type ReactNode } from "react";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import FormControlLabel from "@mui/material/FormControlLabel";
import Checkbox from "@mui/material/Checkbox";
import { feedbackHref, peekRef, releaseHref, updateHref, type PeekAt, type UpdateAt } from "../../routes";
import { deleteRelease, editRelease, publishRelease, publishUpdate, type Release, type Update } from "../../services/docqet/updates";
import type { Feedback } from "../../services/docqet/feedback";
import type { DocqetState } from "../../state";
import { useFeedback } from "../feedback/data";
import { Closed, DocRows, EditableText, TypeIcon, When } from "../feedback/parts";
import { titleOf, users } from "../feedback/pieces";
import { ellipsisSx } from "../indexParts";
import { Cells, Fold, OpenPage, relationSx } from "../peek/PeekBody";
import { PEEK_KINDS } from "../peek/summary";
import { StabilityMark } from "../stability/StabilityMark";
import { dateOf, useTakeBack, useUpdates, type UpdatesData } from "./data";
import { AsUsersSee, UpdateLines, UpdatesPending, answeredBy, kindMix, updatesCount, useSaidAbout } from "./parts";

/*
 * A peek at an update or a release, in the same window as a peek at a doc:
 * what users see, how it stands, what it's about and what it answers.
 */

export const UPDATE_KINDS: Record<UpdateAt["kind"], string> = { update: "Update", release: "Release" };

export function UpdateIcon({ kind, size }: { kind: UpdateAt["kind"]; size: number }) {
  const Icon = kind === "update" ? CampaignOutlinedIcon : LayersOutlinedIcon;
  return <Icon sx={{ fontSize: size, flex: "none", color: "primary.main" }} />;
}

/* What a peek at an update or a release is called. */
export const updateName = ({ all, releases }: UpdatesData, at: UpdateAt): string =>
  (at.kind === "update" ? all.find((u) => u.id === at.id)?.title : releases.find((r) => r.id === at.id)?.name) ?? UPDATE_KINDS[at.kind];

export function UpdatePeekHead({ at, after }: { at: UpdateAt; after: ReactNode }) {
  return (
    <Box component="header" sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0, fontSize: 12.5, fontWeight: 600, color: "text.secondary" }}>
      <UpdateIcon kind={at.kind} size={15} />
      <span>{UPDATE_KINDS[at.kind]}</span>
      <StabilityMark level="prototype" feature="Updates" />
      <Box sx={{ flex: 1 }} />
      {after}
    </Box>
  );
}

export function UpdatePeekBody({ state, at, here }: { state: DocqetState; at: UpdateAt; /* The doc whose page it's over, if any. */ here?: PeekAt }) {
  const { on, settled, all, releases } = useUpdates();
  const update = at.kind === "update" ? all.find((u) => u.id === at.id) : undefined;
  const release = at.kind === "release" ? releases.find((r) => r.id === at.id) : undefined;
  if (update) return <OneUpdate state={state} update={update} here={here} />;
  if (release) return <OneRelease state={state} release={release} updates={all.filter((u) => u.release === release.id)} />;
  if (on !== false && !settled) return <UpdatesPending />;
  return (
    <Box component="p" sx={{ color: "text.secondary" }}>
      {!on ? "This server doesn’t keep updates." : `There’s no such ${at.kind}.`}
    </Box>
  );
}

/* A fold that starts open, with nothing in it left out. */
function Part({ id, label, count, children }: { id: string; label: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return count ? (
    <Fold section={{ id, label, count }} open={open} onToggle={() => setOpen(!open)}>
      {children}
    </Fold>
  ) : null;
}

/* Feedback as a line a piece. */
export function SaidLines({ said }: { said: Feedback[] }) {
  return (
    <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      {said.map((f) => (
        <Box component="li" key={f.id} sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0, fontSize: 13.5 }}>
          <TypeIcon type={f.type} size={16} named />
          <Box
            component="a"
            href={feedbackHref(f.id)}
            sx={[ellipsisSx, { flex: 1, color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }]}
          >
            {titleOf(f)}
          </Box>
          {f.closed ? <Closed /> : null}
          <When at={f.givenAt} />
        </Box>
      ))}
    </Box>
  );
}

function OneUpdate({ state, update: u, here }: { state: DocqetState; update: Update; here?: PeekAt }) {
  const { product, releases, act } = useUpdates();
  const takeBack = useTakeBack();
  const { all: feedback } = useFeedback();
  const answers = answeredBy(u, feedback);
  const said = useSaidAbout(u.id);
  const release = releases.find((r) => r.id === u.release);
  const about = here && u.docs.includes(peekRef(here)) ? `Is about this ${PEEK_KINDS[here.kind].one.toLowerCase()}` : null;
  return (
    <>
      <AsUsersSee update={u} product={product} />
      {about ? (
        <Box sx={relationSx}>
          <LinkRoundedIcon sx={{ fontSize: 16, flex: "none", mt: "1px", color: "primary.main" }} />
          <Box component="span" sx={{ fontWeight: 600 }}>
            {about}
          </Box>
        </Box>
      ) : null}
      <Cells
        cells={[
          { label: "State", value: u.publishedAt ? "Published" : u.publishWhenLive ? "Publishes once it’s live" : "Draft" },
          { label: u.publishedAt ? "When" : "Drafted", value: <When at={dateOf(u)} /> },
          {
            label: "Release",
            value: release ? (
              <Box component="a" href={releaseHref(release.id)} sx={{ color: "inherit" }}>
                {release.name}
              </Box>
            ) : (
              "None"
            ),
          },
        ]}
      />
      <Box sx={{ borderTop: 1, borderColor: "divider" }}>
        <Part id="about" label="About" count={u.docs.length}>
          <DocRows state={state} docs={u.docs} />
        </Part>
        <Part id="answers" label="Answers" count={answers.length}>
          <SaidLines said={answers} />
        </Part>
        <Part id="said" label="Said since" count={said.length}>
          <SaidLines said={said} />
        </Part>
      </Box>
      <Box component="footer" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, pt: 0.5 }}>
        <OpenPage href={updateHref(u.id)} />
        <PublishOrTakeBack
          published={!!u.publishedAt}
          answers={answers}
          onPublish={(close) =>
            act(
              () => publishUpdate(product, u.id, close),
              takeBack.updateShown(() => u.id, u.title),
            )
          }
          onTakeBack={() => takeBack.update(u.id, u.title)}
        />
      </Box>
    </>
  );
}

/* A release has no page: all of it is here, with its name and its line edited where they're read. */
function OneRelease({ state, release: r, updates }: { state: DocqetState; release: Release; updates: Update[] }) {
  const { product, act } = useUpdates();
  const takeBack = useTakeBack();
  const { all: feedback } = useFeedback();
  const docs = [...new Set(updates.flatMap((u) => u.docs))];
  const answers = answeredBy({ answers: updates.flatMap((u) => u.answers) }, feedback);
  return (
    <>
      <Box>
        <Box component="h2" sx={{ m: 0, fontSize: 19, fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.01em" }}>
          <EditableText value={r.name} label="The release’s name" required onSave={(name) => act(() => editRelease(product, r.id, { name }))} />
        </Box>
        <Box sx={{ mt: 0.5, fontSize: 14, color: "text.secondary" }}>
          <EditableText
            value={r.intro}
            label="A line about it"
            placeholder="Add a line about it"
            onSave={(intro) => act(() => editRelease(product, r.id, { intro }))}
          />
        </Box>
      </Box>
      <Cells
        cells={[
          { label: "State", value: r.publishedAt ? "Published" : "Draft" },
          { label: "Updates", value: updates.length },
          { label: r.publishedAt ? "When" : "Started", value: <When at={dateOf(r)} /> },
        ]}
      />
      <Box sx={{ borderTop: 1, borderColor: "divider" }}>
        <Part id="updates" label="Updates" count={updates.length}>
          <Box sx={{ mb: 1, fontSize: 13, color: "text.secondary" }}>{kindMix(updates)}</Box>
          <UpdateLines updates={updates} after={() => null} />
        </Part>
        <Part id="about" label="About, from its updates" count={docs.length}>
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
        <Part id="answers" label="Answers" count={answers.length}>
          <SaidLines said={answers} />
        </Part>
      </Box>
      {updates.length ? null : (
        <Box component="p" sx={{ fontSize: 13.5, color: "text.secondary" }}>
          Nothing&rsquo;s in it yet. Add an update to it from the update&rsquo;s page.
        </Box>
      )}
      <Box component="footer" sx={{ display: "flex", justifyContent: "flex-end", gap: 1, pt: 0.5 }}>
        {r.publishedAt ? null : (
          <Button size="small" onClick={() => act(() => deleteRelease(product, r.id), { what: "Release deleted", detail: r.name })}>
            Delete
          </Button>
        )}
        {updates.length ? (
          <PublishOrTakeBack
            published={!!r.publishedAt}
            answers={answers}
            onPublish={(close) => act(() => publishRelease(product, r.id, close), takeBack.releaseShown(r.id, r.name))}
            onTakeBack={() => takeBack.release(r.id, r.name)}
          />
        ) : null}
      </Box>
    </>
  );
}

/* Shows users something, offering to close the feedback it answers, which stays open unless that's chosen; or takes it back. */
export function PublishOrTakeBack({
  published,
  answers,
  disabled = false,
  onPublish,
  onTakeBack,
}: {
  published: boolean;
  answers: Feedback[];
  disabled?: boolean;
  onPublish: (closeFeedback: boolean) => void;
  onTakeBack: () => void;
}) {
  const [close, setClose] = useState(false);
  const open = answers.filter((f) => !f.closed);
  if (published)
    return (
      <Button size="small" variant="outlined" onClick={onTakeBack}>
        Take back
      </Button>
    );
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: 1 }}>
      {open.length ? (
        <FormControlLabel
          control={<Checkbox size="small" checked={close} onChange={(e) => setClose(e.target.checked)} />}
          label={`Close the feedback it answers, from ${users(open).toLowerCase()}`}
          sx={{ mr: 0, "& .MuiFormControlLabel-label": { fontSize: 13 } }}
        />
      ) : null}
      <Button size="small" variant="contained" disabled={disabled} onClick={() => onPublish(close && open.length > 0)}>
        Publish
      </Button>
    </Box>
  );
}
