import { useState, type ChangeEvent, type KeyboardEvent } from "react";
import Box from "@mui/material/Box";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import { KindIcon } from "../../components/indexParts";
import { filterSx } from "../../components/list/controls";
import { Option, Radio, menuSlots } from "../../components/shell/ProductPicker";
import { STABILITY } from "../../components/stability/stability";
import type { Capability } from "../../state";

/*
 * Which capability to see the rubric for, as a filter is on every list's
 * toolbar: a button saying what's chosen, lit in the accent while one is,
 * opening the same menu a filter does, with a box to find one by name over
 * the choices, as the scope's panel has. "Any capability" comes first, to
 * clear it, then each capability with its level, as the product picker
 * lists its choices.
 */
export function CapabilitySelect({
  capabilities,
  value,
  onChange,
}: {
  capabilities: Capability[];
  value: Capability | null;
  onChange: (capability: Capability | null) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matching = q ? capabilities.filter((c) => c.name.toLowerCase().includes(q)) : capabilities;
  const close = () => {
    setAnchor(null);
    setQuery("");
  };
  const choose = (c: Capability | null) => {
    close();
    if (c?.id !== value?.id) onChange(c);
  };
  /* Typing stays in the box, rather than the menu jumping to an option by its first letter; the arrows still move into the options. */
  const keepTyping = (e: KeyboardEvent) => {
    if (!["ArrowDown", "ArrowUp", "Escape", "Tab"].includes(e.key)) e.stopPropagation();
  };
  return (
    <>
      <Box
        component="button"
        type="button"
        data-on={value ? true : undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
        aria-haspopup="menu"
        aria-expanded={anchor ? true : undefined}
        sx={filterSx}
      >
        Capability
        {value ? <strong>{value.name}</strong> : null}
        <ExpandMoreRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
      </Box>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        disableAutoFocusItem
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { sx: { ...menuSlots(anchor).paper.sx, width: 320 } }, list: { sx: { pt: 0, maxHeight: 420 } } }}
      >
        <Box component="li" role="presentation" sx={{ position: "sticky", top: 0, zIndex: 1, px: 1, pt: 1, pb: 0.5, bgcolor: "background.paper" }}>
          <Box component="label" sx={searchSx}>
            <SearchRoundedIcon aria-hidden sx={{ fontSize: 17, color: "text.disabled" }} />
            <Box
              component="input"
              type="search"
              autoFocus
              value={query}
              placeholder="Find a capability"
              aria-label="Find a capability"
              onKeyDown={keepTyping}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
              sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, bgcolor: "transparent", color: "text.primary", font: "inherit", fontSize: 13.5 }}
            />
          </Box>
        </Box>
        {q ? null : (
          <MenuItem role="menuitemradio" aria-checked={!value} selected={!value} onClick={() => choose(null)}>
            <Radio on={!value} />
            <Option name="Any capability" hint="The rubric as it is, for every project" />
          </MenuItem>
        )}
        {matching.map((c) => {
          const on = c.id === value?.id;
          return (
            <MenuItem key={c.id} role="menuitemradio" aria-checked={on} selected={on} onClick={() => choose(c)}>
              <Radio on={on} />
              <Option icon={<KindIcon kind="capability" />} name={c.name} hint={c.stability ? STABILITY[c.stability].name : "Draft"} />
            </MenuItem>
          );
        })}
        {q && !matching.length ? (
          <Box component="li" role="presentation" sx={{ px: 2, py: 1.5, fontSize: 13, color: "text.disabled" }}>
            No capability matches &ldquo;{query.trim()}&rdquo;.
          </Box>
        ) : null}
      </Menu>
    </>
  );
}

/* The box to find one by name, as the scope's panel has it: its border is the input's focus ring. */
const searchSx = {
  display: "flex",
  alignItems: "center",
  gap: 0.75,
  px: 1.25,
  py: 0.75,
  border: 1,
  borderColor: "surface.borderStrong",
  borderRadius: "8px",
  "&:focus-within": { borderColor: "primary.main" },
} as const;
