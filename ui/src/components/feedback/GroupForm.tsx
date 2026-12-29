// docqet:implements capability:group-matching-feedback
import { useState, type FormEvent } from "react";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import MenuList from "@mui/material/MenuList";
import TextField from "@mui/material/TextField";
import { ellipsisSx } from "../indexParts";
import { useFeedback } from "./data";
import { entriesOf, titleOf, users, type Entry } from "./pieces";

/*
 * Puts feedback about the same thing together: names a group for it, which
 * starts it, or adds it to one there is. Two groups can share a name, so
 * typing one that's taken offers to add to it and doesn't stop another.
 */
export function GroupForm({ chosen, onDone }: { chosen: Entry[]; onDone: (grouped: boolean) => void }) {
  const { all, group, rename } = useFeedback();
  const theirs = chosen.filter((e) => e.group);
  const [name, setName] = useState(theirs[0]?.group?.name ?? "");
  const [saving, setSaving] = useState(false);
  const typed = name.trim();
  const others = entriesOf(all).filter((e) => e.group && !theirs.some((t) => t.id === e.id));
  const same = others.filter((e) => e.group!.name.toLowerCase() === typed.toLowerCase());
  const offered = same.length || theirs.length ? same : others.filter((e) => e.group!.name.toLowerCase().includes(typed.toLowerCase()));
  const alone = chosen.length < 2;

  /* Everything chosen, with the rest of any group chosen, even what isn't showing. */
  const ids = (into?: string) =>
    all.filter((f) => (f.group ? f.group.id !== into && theirs.some((t) => t.id === f.group!.id) : chosen.some((e) => e.id === f.id))).map((f) => f.id);
  const run = async (work: () => Promise<boolean>) => {
    setSaving(true);
    const kept = await work();
    setSaving(false);
    if (kept) onDone(true);
  };
  const make = (e: FormEvent) => {
    e.preventDefault();
    if (!typed || alone || saving) return;
    const into = theirs[0]?.group;
    void run(async () => {
      if (!into) return group(ids(), { name: typed });
      return (await group(ids(into.id), { ...into, name: typed })) && (typed === into.name || rename(into.id, typed));
    });
  };
  return (
    <Box component="form" onSubmit={make}>
      <TextField
        autoFocus
        fullWidth
        size="small"
        label="Name the group"
        placeholder="Such as Split a payment"
        value={name}
        onChange={(e) => setName(e.target.value)}
        helperText={alone ? "A new group takes two or more." : undefined}
        slotProps={{ htmlInput: { maxLength: 120 }, inputLabel: { shrink: true } }}
      />
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 1.25 }}>
        <Button size="small" onClick={() => onDone(false)}>
          Cancel
        </Button>
        <Button type="submit" size="small" variant="contained" disabled={!typed || alone || saving}>
          {saving ? "Saving…" : theirs.length > 1 ? "Combine groups" : theirs.length ? "Add to group" : same.length ? "Make another" : "Make group"}
        </Button>
      </Box>
      {offered.length ? (
        <Box sx={{ mt: 1.25, pt: 1.25, borderTop: 1, borderColor: "divider" }}>
          <Box sx={{ px: 1.25, pb: 0.5, fontSize: 12.5, fontWeight: 600, color: "text.secondary" }}>
            {same.length ? "There’s already one called that. Add to it?" : "Or add to one you have"}
          </Box>
          <MenuList dense sx={{ maxHeight: 220, overflowY: "auto", p: 0 }}>
            {offered.map((e) => (
              <MenuItem key={e.id} disabled={saving} onClick={() => run(() => group(ids(e.id), e.group!))}>
                <LayersOutlinedIcon sx={{ fontSize: 18, color: "primary.main" }} />
                <Box component="span" sx={{ flex: 1, minWidth: 0, fontSize: 13 }}>
                  <Box component="strong" sx={[ellipsisSx, { display: "block", fontWeight: 600 }]}>
                    {e.group!.name}
                  </Box>
                  <Box component="span" sx={[ellipsisSx, { display: "block", color: "text.secondary" }]}>
                    {users(e.items)}, {titleOf(e.items[0])}
                  </Box>
                </Box>
              </MenuItem>
            ))}
          </MenuList>
        </Box>
      ) : null}
    </Box>
  );
}
