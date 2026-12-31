// docqet:implements capability:publish-an-update capability:group-updates-into-a-release
import { useState, type FormEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import TextField from "@mui/material/TextField";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";
import { DialogBar } from "../../components/DialogBar";
import { users } from "../../components/feedback/pieces";
import { useTakeBack, useUpdates } from "../../components/updates/data";
import type { Feedback } from "../../services/docqet/feedback";
import { editUpdate, publishUpdate, type Update } from "../../services/docqet/updates";

type When = "now" | "live" | "release";

/*
 * Asks when users see a draft: now, once its commits are live, or with a
 * release. Only now offers to close the feedback it answers, since that's
 * the only one that shows it to anyone yet.
 */
export function PublishDialog({ update: u, answers, onClose }: { update: Update; answers: Feedback[]; onClose: () => void }) {
  const { product, releases, save } = useUpdates();
  const takeBack = useTakeBack();
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const drafts = releases.filter((r) => r.project === u.project && !r.publishedAt);
  const within = releases.find((r) => r.id === u.release);
  const waiting = drafts.find((r) => r.id === u.release);
  const [when, setWhen] = useState<When>(u.publishWhenLive ? "live" : waiting ? "release" : "now");
  const [release, setRelease] = useState(waiting?.id ?? drafts[0]?.id ?? "");
  const [closing, setClosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const open = answers.filter((f) => !f.closed);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const kept = await (when === "now"
      ? save(() => publishUpdate(product, u.id, closing && open.length > 0), { done: takeBack.updateShown(() => u.id, u.title) })
      : save(() => editUpdate(product, u.id, when === "live" ? { publishWhenLive: true, release: "" } : { publishWhenLive: false, release })));
    setSaving(false);
    if (kept) onClose();
  };

  const title = "Publish this update";
  return (
    <Dialog
      open
      onClose={() => !saving && onClose()}
      fullScreen={phone}
      fullWidth
      maxWidth={false}
      slotProps={{ paper: { "aria-label": title, "aria-labelledby": undefined, sx: { maxWidth: { sm: 480 } } } }}
    >
      <DialogBar title={title} onClose={() => !saving && onClose()} />
      <Box component="form" onSubmit={submit}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, p: 2.5 }}>
          <RadioGroup aria-label="When users see it" value={when} onChange={(_e, v) => setWhen(v as When)} sx={{ gap: 1 }}>
            <Choice value="now" chosen={when} name="Now">
              Users see it straight away.
            </Choice>
            <Choice value="live" chosen={when} name="Once it’s live" disabled={!u.commits.length}>
              {u.commits.length
                ? `When the pipeline that deploys the app says ${u.commits.length === 1 ? "its commit is" : "all its commits are"} live. If yours doesn’t say so, publish it by hand.${within ? ` This takes it out of ${within.name}.` : ""}`
                : "Add the commits that made the change first, so there’s a way to know."}
            </Choice>
            <Choice value="release" chosen={when} name="With a release" disabled={!drafts.length}>
              {drafts.length
                ? `Users see it when the release is published.${within?.publishedAt ? ` This takes it out of ${within.name}.` : ""}`
                : "There’s no draft release. Start one from the list of updates."}
            </Choice>
          </RadioGroup>
          {when === "release" ? (
            <TextField select size="small" label="Release" value={release} onChange={(e) => setRelease(e.target.value)}>
              {drafts.map((r) => (
                <MenuItem key={r.id} value={r.id}>
                  {r.name}
                </MenuItem>
              ))}
            </TextField>
          ) : null}
          {when === "now" && open.length ? (
            <FormControlLabel
              control={<Checkbox size="small" checked={closing} onChange={(e) => setClosing(e.target.checked)} />}
              label={`Close the feedback it answers, from ${users(open).toLowerCase()}`}
              sx={{ "& .MuiFormControlLabel-label": { fontSize: 13.5 } }}
            />
          ) : null}
        </Box>
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, px: 2.5, py: 1.5, borderTop: 1, borderColor: "divider" }}>
          <Button size="small" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" size="small" variant="contained" loading={saving}>
            {when === "now" ? "Publish" : when === "live" ? "Publish once it’s live" : waiting?.id === release ? "Keep in the release" : "Add to the release"}
          </Button>
        </Box>
      </Box>
    </Dialog>
  );
}

function Choice({ value, chosen, name, disabled = false, children }: { value: When; chosen: When; name: string; disabled?: boolean; children: ReactNode }) {
  return (
    <FormControlLabel
      value={value}
      disabled={disabled}
      control={<Radio size="small" />}
      label={
        <>
          <Box component="strong" sx={{ display: "block", fontSize: 14, fontWeight: 600 }}>
            {name}
          </Box>
          <Box component="span" sx={{ fontSize: 13, color: "text.secondary" }}>
            {children}
          </Box>
        </>
      }
      sx={{
        alignItems: "flex-start",
        m: 0,
        py: 1,
        pl: 0.5,
        pr: 1.5,
        border: 1,
        borderColor: value === chosen ? "primary.main" : "surface.borderStrong",
        borderRadius: "8px",
        "& .MuiFormControlLabel-label": { pt: 0.75 },
      }}
    />
  );
}
