// docqet:implements capability:view-updates
import { useState, type ReactNode } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Popover from "@mui/material/Popover";
import { IconButtonTip, TypeIcon } from "../../components/feedback/parts";
import { entriesOf, titleOf, users, type Entry } from "../../components/feedback/pieces";
import { ellipsisSx } from "../../components/indexParts";
import { TrailRow, View } from "../../components/shell/layout";
import { SECTION_ICONS } from "../../components/shell/sectionIcons";
import { StabilityMark } from "../../components/stability/StabilityMark";
import { feedbackGroupHref, feedbackHref, navigate, sectionHref } from "../../routes";
import type { Feedback } from "../../services/docqet/feedback";

/* What an update's page and a release's share. */

/* The page around either: where it sits, and what can be done with it across from that. */
export function UpdatesPage({ title, actions, children }: { title: string; actions: ReactNode; children: ReactNode }) {
  return (
    <View title={title}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.75 }}>
        <TrailRow>
          <Box component="a" href={sectionHref("updates")} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, "& svg": { fontSize: 14 } }}>
            {SECTION_ICONS.updates}
            Updates
          </Box>
          <StabilityMark level="prototype" feature="Updates" />
        </TrailRow>
        {actions}
      </Box>
      {children}
    </View>
  );
}

/* Deletes a draft for good, so it asks first, saying what goes, then leaves its page. */
export function DeleteDraft({ what, loses, onDelete }: { what: string; loses: string; onDelete: () => Promise<boolean> }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    const gone = await onDelete();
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
        slotProps={{ paper: { role: "dialog", "aria-label": `Delete this ${what}`, sx: { mt: 0.75, p: 2, width: 320 } } }}
      >
        <Box component="h2" sx={{ m: 0, fontSize: 15, fontWeight: 650 }}>
          Delete this {what}?
        </Box>
        <Box component="p" sx={{ mt: 0.75, fontSize: 13.5, color: "text.secondary" }}>
          {loses} You can&rsquo;t undo it.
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

/* What users never see, beside what they do. */
export function TeamCard({ note, children }: { note?: string; children: ReactNode }) {
  return (
    <Box
      component="aside"
      aria-label="Only the team sees"
      sx={{ display: "flex", flexDirection: "column", gap: 1.75, p: 2, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px" }}
    >
      <Box>
        <Box component="h2" sx={{ m: 0, fontSize: 14, fontWeight: 700 }}>
          Only the team sees
        </Box>
        {note ? (
          <Box component="p" sx={{ mt: 0.25, fontSize: 12.5, color: "text.secondary" }}>
            {note}
          </Box>
        ) : null}
      </Box>
      {children}
    </Box>
  );
}

export function Row({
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
  /* What the button that takes it off says. */
  remove?: string;
  onRemove?: () => void;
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
      {onRemove ? (
        <IconButtonTip label={remove ?? `Remove ${name}`} onClick={onRemove}>
          <CloseRoundedIcon />
        </IconButtonTip>
      ) : null}
    </Box>
  );
}

/* A piece or group of feedback that's answered, with how many users it's from. */
export function AnswerRow({ entry: e, onRemove }: { entry: Entry; onRemove?: () => void }) {
  return (
    <Row
      icon={e.group ? <LayersOutlinedIcon sx={{ fontSize: 18, flex: "none", color: "primary.main" }} /> : <TypeIcon type={e.items[0].type} named />}
      href={e.group ? feedbackGroupHref(e.id) : feedbackHref(e.id)}
      name={e.group?.name ?? titleOf(e.items[0])}
      note={users(e.items)}
      onRemove={onRemove}
    />
  );
}

export function None({ children }: { children: ReactNode }) {
  return <Box sx={{ fontSize: 13, color: "text.secondary" }}>{children}</Box>;
}

/* The pieces and groups of feedback some answers name. A piece that has since joined a group is still an answer of its own. */
export const entriesAnswered = (answers: string[], all: Feedback[]): Entry[] => [
  ...entriesOf(all.filter((f) => answers.includes(f.group?.id ?? f.id))),
  ...all.filter((f) => f.group && answers.includes(f.id)).map((f): Entry => ({ id: f.id, group: null, items: [f] })),
];
