// docqet:implements capability:group-updates-into-a-release
import { useState, type FormEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import FormControlLabel from "@mui/material/FormControlLabel";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";
import type { Feedback } from "../../services/docqet/feedback";
import { publishRelease, type Release, type Update } from "../../services/docqet/updates";
import { DialogBar } from "../DialogBar";
import { users } from "../feedback/pieces";
import { useTakeBack, useUpdates } from "./data";
import { UpdateKindIcon, updatesCount } from "./parts";

/*
 * Publishes a release or takes it back, on its page and in a peek at it.
 * Either is to several updates at once, so each says what it does first. A
 * published one with drafts added since offers to publish those.
 * `children` go between the two.
 */
export function ReleaseButtons({ release: r, updates, answers, children }: { release: Release; updates: Update[]; answers: Feedback[]; children?: ReactNode }) {
  const [open, setOpen] = useState<"publish" | "take-back" | null>(null);
  const close = () => setOpen(null);
  const drafts = updates.filter((u) => !u.publishedAt);
  const more = !!r.publishedAt && drafts.length > 0;
  return (
    <>
      {r.publishedAt ? (
        <Button size="small" variant="outlined" aria-haspopup="dialog" onClick={() => setOpen("take-back")}>
          Take back
        </Button>
      ) : null}
      {children}
      {more || (!r.publishedAt && updates.length) ? (
        <Button size="small" variant="contained" aria-haspopup="dialog" onClick={() => setOpen("publish")}>
          {more ? `Publish ${drafts.length} more` : "Publish"}
        </Button>
      ) : null}
      {open === "publish" ? <PublishRelease release={r} updates={updates} drafts={drafts} answers={answers} onClose={close} /> : null}
      {open === "take-back" ? <TakeBackRelease release={r} out={updates.length - drafts.length} onClose={close} /> : null}
    </>
  );
}

function PublishRelease({
  release: r,
  updates,
  drafts,
  answers,
  onClose,
}: {
  release: Release;
  updates: Update[];
  drafts: Update[];
  answers: Feedback[];
  onClose: () => void;
}) {
  const { product, save } = useUpdates();
  const takeBack = useTakeBack();
  const [closing, setClosing] = useState(false);
  const open = answers.filter((f) => !f.closed);
  const more = !!r.publishedAt;
  const out = updates.length - drafts.length;
  return (
    <Asking
      title={more ? `Publish ${updatesCount(drafts.length)} more` : `Publish ${r.name}`}
      yes={drafts.length ? `Publish ${updatesCount(drafts.length)}` : "Publish the release"}
      no="Cancel"
      onClose={onClose}
      onYes={() =>
        save(() => publishRelease(product, r.id, closing && open.length > 0), {
          /* Taking back the release takes back everything in it, so that's only offered when all of it went out just now. */
          done: more
            ? { what: `${updatesCount(drafts.length)} published`, detail: r.name }
            : out
              ? { what: "Release published", detail: r.name }
              : takeBack.releaseShown(r.id, r.name),
        })
      }
    >
      <p>
        {more
          ? out
            ? `Users see ${r.name} already. What’s been added to it since goes out now.`
            : `Users don’t see ${r.name} now, since nothing in it is out. They see it again with what goes out now.`
          : `Users see it straight away, with ${updates.length === 1 ? "the update" : `all ${updates.length} updates`} in it.`}
        {!more && out
          ? ` ${out === updates.length ? "Users can see what’s in it already, dated as it is." : `${out} of them ${out === 1 ? "is" : "are"} out already, and keep${out === 1 ? "s its date" : " their dates"}.`}`
          : ""}
      </p>
      <Box component="ul" sx={{ maxHeight: 280, overflowY: "auto", px: 1.75, py: 0.75, border: 1, borderColor: "surface.borderStrong", borderRadius: "8px" }}>
        {(more ? drafts : updates).map((u) => (
          <Box component="li" key={u.id} sx={{ display: "flex", alignItems: "center", gap: 1.25, minHeight: 34 }}>
            <UpdateKindIcon kind={u.kind} />
            <Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
              {u.title}
            </Box>
          </Box>
        ))}
      </Box>
      {open.length ? (
        <FormControlLabel
          control={<Checkbox size="small" checked={closing} onChange={(e) => setClosing(e.target.checked)} />}
          label={
            /* The server closes what every update in it answers, not only those going out now. */
            more && out
              ? `Close the feedback everything in the release answers, updates already out included, from ${users(open).toLowerCase()}`
              : `Close the feedback ${updates.length === 1 ? "it answers" : "they answer"}, from ${users(open).toLowerCase()}`
          }
          sx={{ "& .MuiFormControlLabel-label": { fontSize: 13.5 } }}
        />
      ) : null}
    </Asking>
  );
}

/* `out` is how many of its updates users can see. */
function TakeBackRelease({ release: r, out, onClose }: { release: Release; out: number; onClose: () => void }) {
  const takeBack = useTakeBack();
  return (
    <Asking
      title={`Take back ${r.name}?`}
      yes={out ? `Take back ${updatesCount(out)}` : "Take it back"}
      no="Keep it"
      onClose={onClose}
      onYes={() => takeBack.release(r.id, r.name)}
    >
      <p>
        {out
          ? `Users stop seeing it and the ${out === 1 ? "update" : `${out} updates`} in it that ${out === 1 ? "is" : "are"} out. It all becomes drafts again, and nothing written is lost.`
          : "It becomes a draft again, and nothing written is lost."}
      </p>
      {out ? <p>Published again, {out === 1 ? "it’s" : "they’re"} dated that day.</p> : null}
    </Asking>
  );
}

/* Says what's about to happen, then does it. It stays open when that isn't kept. */
function Asking({
  title,
  yes,
  no,
  onYes,
  onClose,
  children,
}: {
  title: string;
  yes: string;
  no: string;
  onYes: () => Promise<boolean>;
  onClose: () => void;
  children: ReactNode;
}) {
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const [busy, setBusy] = useState(false);
  const close = () => !busy && onClose();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const kept = await onYes();
    setBusy(false);
    if (kept) onClose();
  };
  return (
    <Dialog
      open
      onClose={close}
      fullScreen={phone}
      fullWidth
      maxWidth={false}
      slotProps={{ paper: { "aria-label": title, "aria-labelledby": undefined, sx: { maxWidth: { sm: 480 } } } }}
    >
      <DialogBar title={title} onClose={close} />
      <Box component="form" onSubmit={submit}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, p: 2.5, fontSize: 14 }}>{children}</Box>
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, px: 2.5, py: 1.5, borderTop: 1, borderColor: "divider" }}>
          <Button size="small" disabled={busy} onClick={close}>
            {no}
          </Button>
          <Button type="submit" size="small" variant="contained" loading={busy}>
            {yes}
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
}
