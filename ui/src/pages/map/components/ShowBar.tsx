// docqet:implements capability:choose-what-the-map-shows component:map-page
import { useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import { KindIcon } from "../../../components/indexParts";
import { MenuGroup, menuSlots } from "../../../components/shell/ProductPicker";
import { panelSx } from "./Canvas";
import type { DocqetState } from "../../../state";
import {
  GROUPS,
  KINDS,
  LAYERS,
  PRESETS,
  SHOWABLE,
  groupsFor,
  kindsIn,
  presetOf,
  relationshipOf,
  withKind,
  withRelationship,
  type Group,
  type MapKind,
  type Shown,
  type Stack,
} from "../kinds";

/*
 * What the map shows, floating over its top left as the coloring bar does
 * beside it: the question it answers, from the presets, and the kinds it
 * shows, each turned on or off, with the one relationship it draws lines
 * for, and how features and capabilities are grouped. Lines show only from
 * what's hovered or selected, so any number of kinds stays readable.
 * Grouping by project is offered only while several projects are showing,
 * and by initiative only while there are any.
 */
export function ShowBar({
  shown,
  onShown,
  group,
  onGroup,
  stack,
  onStack,
  state,
}: {
  shown: Shown;
  onShown: (shown: Shown) => void;
  group: Group;
  onGroup: (group: Group) => void;
  stack: Stack;
  onStack: (stack: Stack) => void;
  state: DocqetState;
}) {
  const [questions, setQuestions] = useState<HTMLElement | null>(null);
  const [groups, setGroups] = useState<HTMLElement | null>(null);
  const [kinds, setKinds] = useState<HTMLElement | null>(null);
  /* The kind whose relationships are open, and the row they open from. */
  const [lines, setLines] = useState<{ kind: MapKind; at: HTMLElement } | null>(null);
  const preset = presetOf(shown);
  const count = kindsIn(shown).length;
  return (
    <Box
      sx={[panelSx, { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 10px", p: "4px 6px 4px 10px", maxWidth: "100%" }]}
      data-no-pan
      role="group"
      aria-label="What the map shows"
    >
      <Box component="span" sx={{ fontSize: 12.5, color: "text.secondary" }}>
        Show
      </Box>
      <Box component="span" sx={trackSx}>
        <Trigger open={!!questions} onClick={(e) => setQuestions(e)}>
          {preset ? preset.question : "Your own view"}
        </Trigger>
        <Trigger open={!!kinds} onClick={(e) => setKinds(e)}>
          {count === 1 ? "1 kind" : `${count} kinds`}
        </Trigger>
        <Trigger open={!!groups} onClick={(e) => setGroups(e)}>
          {GROUPS.find((g) => g.id === group)?.label}
        </Trigger>
      </Box>

      <Menu anchorEl={groups} open={!!groups} onClose={() => setGroups(null)} slotProps={menuSlots(groups)}>
        <MenuGroup>Group features by</MenuGroup>
        {groupsFor(state).map((g) => (
          <MenuItem
            key={g.id}
            selected={g.id === group}
            onClick={() => {
              onGroup(g.id);
              setGroups(null);
            }}
          >
            <Check on={g.id === group} />
            {g.name}
          </MenuItem>
        ))}
      </Menu>

      <Menu anchorEl={questions} open={!!questions} onClose={() => setQuestions(null)} slotProps={menuSlots(questions)}>
        <MenuGroup>Questions</MenuGroup>
        {PRESETS.map((p) => (
          <MenuItem
            key={p.id}
            selected={preset?.id === p.id}
            onClick={() => {
              onShown(p.shown);
              setQuestions(null);
            }}
          >
            <Check on={preset?.id === p.id} />
            {p.question}
          </MenuItem>
        ))}
      </Menu>

      <Menu anchorEl={kinds} open={!!kinds} onClose={() => setKinds(null)} slotProps={{ paper: { sx: { mt: 0.75, width: 300 } } }}>
        {LAYERS.flatMap((layer) => [
          <MenuGroup key={layer.id}>{layer.name}</MenuGroup>,
          ...SHOWABLE.filter((kind) => KINDS[kind].layer === layer.id).flatMap((kind) => {
            const on = kind in shown;
            const relation = relationshipOf(kind, shown[kind] ?? null);
            const row = (
              <MenuItem key={kind} role="menuitemcheckbox" aria-checked={on} onClick={() => onShown(withKind(shown, kind, !on))}>
                <Check on={on} />
                <KindIcon kind={kind} />
                {KINDS[kind].many}
              </MenuItem>
            );
            if (!on) return [row];
            /* Capabilities, while features show too, stack as rows on them or as cards in them. */
            const stacking =
              kind === "capability" && "feature" in shown ? (
                <MenuItem
                  key={`${kind}:stack`}
                  role="menuitemcheckbox"
                  aria-checked={stack === "cards"}
                  onClick={() => onStack(stack === "cards" ? "rows" : "cards")}
                  sx={{ pl: "34px", py: "3px", fontSize: 12.5, color: "text.secondary" }}
                >
                  <Check on={stack === "cards"} />
                  As cards in their features
                </MenuItem>
              ) : null;
            if (!KINDS[kind].relationships.length) return [row, stacking].filter((x) => x !== null);
            return [
              row,
              ...(stacking ? [stacking] : []),
              <MenuItem
                key={`${kind}:lines`}
                aria-haspopup="menu"
                onClick={(e) => setLines({ kind, at: e.currentTarget })}
                sx={{ pl: "56px", py: "3px", fontSize: 12.5, color: "text.secondary" }}
              >
                Lines to
                <Box component="strong" sx={{ fontWeight: 600, color: relation ? "text.primary" : "text.disabled" }}>
                  {relation ? relation.label : "none"}
                </Box>
                <ExpandMoreRoundedIcon aria-hidden sx={{ fontSize: 16, ml: "auto" }} />
              </MenuItem>,
            ];
          }),
        ])}
        <Box component="li" role="presentation" sx={{ px: 1.25, pt: 1, pb: 0.5, fontSize: 12, lineHeight: 1.5, color: "text.disabled" }}>
          Lines show from what you hover or select. What has none is dimmed.
        </Box>
      </Menu>

      <Menu
        anchorEl={lines?.at}
        open={!!lines}
        onClose={() => setLines(null)}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { ml: 0.75 } } }}
      >
        {lines
          ? [
              <MenuGroup key="group">Lines from {KINDS[lines.kind].many.toLowerCase()} to</MenuGroup>,
              ...[null, ...KINDS[lines.kind].relationships].map((r) => {
                const chosen = (shown[lines.kind] ?? null) === (r?.id ?? null);
                return (
                  <MenuItem
                    key={r?.id ?? "none"}
                    selected={chosen}
                    onClick={() => {
                      onShown(withRelationship(shown, lines.kind, r?.id ?? null));
                      setLines(null);
                    }}
                  >
                    <Check on={chosen} />
                    {r ? (
                      <>
                        <KindIcon kind={r.target} />
                        {r.label}
                      </>
                    ) : (
                      <Box component="span" sx={{ color: "text.secondary" }}>
                        No lines
                      </Box>
                    )}
                  </MenuItem>
                );
              }),
            ]
          : null}
      </Menu>
    </Box>
  );
}

/* One of the bar's choices: lit while its menu is open, as the coloring bar's chosen one is. */
function Trigger({ open, onClick, children }: { open: boolean; onClick: (at: HTMLElement) => void; children: ReactNode }) {
  return (
    <Box component="button" type="button" sx={triggerSx} aria-haspopup="menu" aria-expanded={open} onClick={(e) => onClick(e.currentTarget)}>
      {children}
      <ExpandMoreRoundedIcon aria-hidden sx={{ fontSize: 16, mr: "-4px" }} />
    </Box>
  );
}

/* Room for a tick, so names line up whether or not one is ticked. */
function Check({ on }: { on: boolean }) {
  return (
    <Box component="span" sx={{ width: 16, flex: "none", display: "inline-flex", color: "primary.main" }}>
      {on ? <CheckRoundedIcon sx={{ fontSize: 16 }} /> : null}
    </Box>
  );
}

/* The choices' track, as the coloring bar's segmented control has. */
const trackSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  p: "2px",
  gap: "2px",
  borderRadius: "6px",
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 5%, transparent)`,
};

const triggerSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: "2px",
  font: "inherit",
  fontSize: 12.5,
  fontWeight: 550,
  height: 26,
  px: 1.25,
  color: "text.primary",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "4px",
  cursor: "pointer",
  whiteSpace: "nowrap",
  "&:hover": { color: "primary.main" },
  "&[aria-expanded=true]": { color: "primary.main", bgcolor: "background.paper", boxShadow: 1 },
};
