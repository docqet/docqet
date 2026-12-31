// docqet:implements capability:delete-feedback
import { useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Popover from "@mui/material/Popover";
import type { Feedback } from "../../services/docqet/feedback";
import { useFeedback } from "./data";
import { titleOf } from "./pieces";

/* Deletes feedback for good, so it asks first. `onDeleted` runs once all of it is gone. */
export function DeleteFeedback({ items, onDeleted }: { items: Feedback[]; onDeleted: () => void }) {
  const { remove } = useFeedback();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [busy, setBusy] = useState(false);
  const one = items.length === 1;
  const what = one ? "this feedback" : `${items.length} pieces of feedback`;
  const run = async () => {
    setBusy(true);
    const gone = await remove(
      items.map((f) => f.id),
      { what: one ? "Feedback deleted" : `${items.length} pieces of feedback deleted`, detail: one ? titleOf(items[0]) : undefined },
    );
    setBusy(false);
    setAnchor(null);
    if (gone) onDeleted();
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
        slotProps={{ paper: { role: "dialog", "aria-label": `Delete ${what}`, sx: { mt: 0.75, p: 2, width: 320 } } }}
      >
        <Box component="h2" sx={{ m: 0, fontSize: 15, fontWeight: 650 }}>
          Delete {what}?
        </Box>
        <Box component="p" sx={{ mt: 0.75, fontSize: 13.5, color: "text.secondary" }}>
          {one ? "What was said and everything that came with it goes" : "What was said in each and everything that came with them goes"} for good. You
          can&rsquo;t undo it.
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
