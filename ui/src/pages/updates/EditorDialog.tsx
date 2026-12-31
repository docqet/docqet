// docqet:implements capability:write-an-update capability:group-updates-into-a-release
import { useState, type FormEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";
import { DialogBar } from "../../components/DialogBar";

/*
 * Where an update or a release is written or changed: its fields, beside how
 * users will see it. Closing it with something unsaved asks first.
 */
export function EditorDialog({
  title,
  note,
  save,
  dirty,
  ready,
  made,
  saving,
  onSubmit,
  onLeave,
  preview,
  children,
}: {
  title: string;
  /* Who sees what's saved. */
  note: string;
  /* What the button that saves says. */
  save: string;
  dirty: boolean;
  /* Whether it's all there to save. */
  ready: boolean;
  /* Whether a new one was kept before something else failed, so there's a draft already and the rest is still to save. */
  made: boolean;
  saving: boolean;
  onSubmit: () => void;
  onLeave: () => void;
  preview: ReactNode;
  children: ReactNode;
}) {
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const [leaving, setLeaving] = useState(false);
  const can = ready && (dirty || made) && !saving;
  const close = () => {
    if (saving) return;
    if (dirty) setLeaving(true);
    else onLeave();
  };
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
      <Box
        component="form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (!can) return;
          setLeaving(false);
          onSubmit();
        }}
        sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}
      >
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
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2.25, minWidth: 0 }}>{children}</Box>
          {preview}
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
            {leaving ? (made ? "The draft is saved, but not what you’ve changed since. Close it anyway?" : "You haven’t saved this. Close it anyway?") : note}
          </Box>
          {leaving ? (
            <>
              {/* First, where Cancel was, so a second click on it doesn't discard anything. */}
              <Button key="keep" size="small" variant="contained" autoFocus onClick={() => setLeaving(false)}>
                Keep writing
              </Button>
              <Button key="discard" size="small" color="error" onClick={onLeave}>
                Discard changes
              </Button>
            </>
          ) : (
            <>
              <Button key="cancel" size="small" disabled={saving} onClick={close}>
                Cancel
              </Button>
              <Button key="save" type="submit" size="small" variant="contained" loading={saving} disabled={!can}>
                {save}
              </Button>
            </>
          )}
        </Box>
      </Box>
    </Dialog>
  );
}

/*
 * A card in What's new, drawn as `@docqet/react` draws its panel until an
 * app gives it a theme, so always in light colors.
 */
export function InWhatsNew({ app, children }: { app: string; children: ReactNode }) {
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
          <Box sx={{ overflow: "hidden", bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "12px" }}>{children}</Box>
        </Box>
      </Box>
    </Box>
  );
}
