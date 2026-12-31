// docqet:implements capability:categorize-feedback
import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import BackHandOutlinedIcon from "@mui/icons-material/BackHandOutlined";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import FavoriteBorderRoundedIcon from "@mui/icons-material/FavoriteBorderRounded";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import NewLabelOutlinedIcon from "@mui/icons-material/NewLabelOutlined";
import ThumbDownOutlinedIcon from "@mui/icons-material/ThumbDownOutlined";
import Box from "@mui/material/Box";
import InputBase from "@mui/material/InputBase";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import type { SvgIconComponent } from "@mui/icons-material";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { KindIcon, ellipsisSx } from "../indexParts";
import { nameOf } from "../peek/PeekBody";
import { useFeedback, docAt } from "./data";
import { docHref } from "../../routes";
import { projectName, type DocqetState } from "../../state";
import type { Feedback, FeedbackType } from "../../services/docqet/feedback";
import { TYPE_IDS, titleOf } from "./pieces";

/* The pieces every view of feedback shares: its types, its summary, its docs, and how long ago it was given. */

type TypeSaid = { name: string; means: string; icon: SvgIconComponent };
const NO_TYPE: TypeSaid = { name: "No type", means: "Nobody has said what it is yet", icon: NewLabelOutlinedIcon };
const TYPES: Record<FeedbackType, TypeSaid> = {
  issue: { name: "Issue", means: "They hit something broken, slow or in their way", icon: ThumbDownOutlinedIcon },
  idea: { name: "Idea", means: "They want something added or changed", icon: LightbulbOutlinedIcon },
  question: { name: "Question", means: "They’re unsure how something works or where it is", icon: BackHandOutlinedIcon },
  praise: { name: "Praise", means: "They like something as it is", icon: FavoriteBorderRoundedIcon },
};

export const typeOf = (type: FeedbackType | null): TypeSaid => (type ? TYPES[type] : NO_TYPE);

/* A type's icon, quiet, since a type isn't a doc's kind. `named` says it aloud, where its name isn't beside it. */
export function TypeIcon({ type, size = 18, named = false }: { type: FeedbackType | null; size?: number; named?: boolean }) {
  const { icon: Icon, name } = typeOf(type);
  const icon = (
    <Icon
      aria-hidden={!named}
      aria-label={named ? name : undefined}
      role={named ? "img" : undefined}
      sx={{ fontSize: size, flex: "none", color: "text.secondary" }}
    />
  );
  return named ? <Tooltip title={name}>{icon}</Tooltip> : icon;
}

/* Says what feedback is: a button, drawn by the caller, opening each type with what it means. */
export function TypeMenu({
  value,
  onPick,
  children,
}: {
  /* The type it has now, or undefined where it's for several. */
  value?: FeedbackType | null;
  onPick: (type: FeedbackType | null) => void;
  children: (open: { onClick: (e: MouseEvent<HTMLElement>) => void; "aria-haspopup": "menu"; "aria-expanded": boolean }) => ReactNode;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      {children({ onClick: (e) => setAnchor(e.currentTarget), "aria-haspopup": "menu", "aria-expanded": Boolean(anchor) })}
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} slotProps={{ paper: { sx: { mt: 0.75, width: 320 } } }}>
        {TYPE_IDS.map((t) => (
          <MenuItem
            key={t ?? "none"}
            role="menuitemradio"
            aria-checked={value === t}
            selected={value === t}
            sx={{ alignItems: "flex-start", whiteSpace: "normal" }}
            onClick={() => {
              setAnchor(null);
              if (value !== t) onPick(t);
            }}
          >
            <TypeIcon type={t} />
            <Box component="span" sx={{ flex: 1, minWidth: 0, fontSize: 13.5 }}>
              <Box component="strong" sx={{ display: "block", fontWeight: 600 }}>
                {typeOf(t).name}
              </Box>
              <Box component="span" sx={{ display: "block", fontSize: 12.5, color: "text.secondary" }}>
                {typeOf(t).means}
              </Box>
            </Box>
            {value === t ? <CheckRoundedIcon sx={{ fontSize: 17, color: "primary.main" }} /> : null}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31536000],
  ["month", 2592000],
  ["week", 604800],
  ["day", 86400],
  ["hour", 3600],
  ["minute", 60],
];
const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

/* How long ago, as in "2 hours ago". */
function ago(at: string): string {
  const seconds = (Date.parse(at) - Date.now()) / 1000;
  const [unit, size] = UNITS.find(([, s]) => Math.abs(seconds) >= s) ?? ["second", 1];
  return unit === "second" ? "just now" : RELATIVE.format(Math.trunc(seconds / size), unit);
}

export function When({ at }: { at: string }) {
  return (
    <Tooltip title={new Date(at).toLocaleString(undefined, { dateStyle: "full", timeStyle: "short" })}>
      <Box component="time" dateTime={at} sx={{ fontSize: 12.5, color: "text.secondary", whiteSpace: "nowrap" }}>
        {ago(at)}
      </Box>
    </Tooltip>
  );
}

/* That a piece is closed, or everything in a group is. Open is the usual, so it isn't said. */
export function Closed() {
  return (
    <Box
      component="span"
      sx={{
        flex: "none",
        px: "7px",
        fontSize: 11,
        fontWeight: 600,
        lineHeight: "18px",
        color: "text.secondary",
        border: 1,
        borderColor: "surface.borderStrong",
        borderRadius: 999,
      }}
    >
      Closed
    </Box>
  );
}

/* Text edited where it's read: plain until it's hovered or focused, and kept on Enter or on leaving it. Esc puts it back. */
export function EditableText({
  value,
  label,
  placeholder,
  required = false,
  onSave,
  sx,
}: {
  value: string;
  label: string;
  placeholder?: string;
  /* Left empty, it goes back to what it was. */
  required?: boolean;
  onSave: (value: string) => void;
  sx?: SystemStyleObject<Theme>;
}) {
  const [text, setText] = useState(value);
  const [was, setWas] = useState(value);
  if (value !== was) {
    setWas(value);
    setText(value);
  }
  const commit = () => {
    const next = text.trim().replace(/\s+/g, " ");
    setText(next || !required ? next : value);
    if (next !== value && (next || !required)) onSave(next);
  };
  return (
    <InputBase
      multiline
      fullWidth
      value={text}
      placeholder={placeholder}
      inputProps={{ "aria-label": label, maxLength: 120 }}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e: KeyboardEvent<HTMLElement>) => {
        if (e.key !== "Enter" && e.key !== "Escape") return;
        e.preventDefault();
        if (e.key === "Escape") setText(value);
        else (e.target as HTMLElement).blur();
      }}
      sx={[
        {
          width: "calc(100% + 16px)",
          mx: -1,
          px: "7px",
          py: "3px",
          font: "inherit",
          letterSpacing: "inherit",
          border: 1,
          borderColor: "transparent",
          borderRadius: "7px",
          "&:hover": { borderColor: "divider" },
          "&.Mui-focused": { borderColor: "primary.main", bgcolor: "background.default" },
        },
        sx ?? {},
      ]}
    />
  );
}

/* What users' feedback is about, as a link to each doc, or its ID when it isn't showing. `after` sits at each one's right. */
export function DocRows({ state, docs, after }: { state: DocqetState; docs: string[]; after?: (ref: string, name: string) => ReactNode }) {
  if (!docs.length) return <Box sx={{ fontSize: 13, color: "text.secondary" }}>Not about a doc yet.</Box>;
  return (
    <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      {docs.map((ref) => {
        const at = docAt(state, ref);
        const name = at ? nameOf(state, at) : ref.slice(ref.indexOf(":") + 1);
        return (
          <Box component="li" key={ref} sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0, fontSize: 13.5 }}>
            {at ? (
              <Box
                component="a"
                href={docHref(at.kind, at.id)}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  flex: 1,
                  minWidth: 0,
                  color: "text.primary",
                  textDecoration: "none",
                  "&:hover": { color: "primary.main" },
                }}
              >
                <KindIcon kind={at.kind} />
                <Box component="span" sx={ellipsisSx}>
                  {name}
                </Box>
              </Box>
            ) : (
              <Tooltip title="It isn’t in what’s showing">
                <Box component="span" sx={[ellipsisSx, { flex: 1, color: "text.secondary" }]}>
                  {name}
                </Box>
              </Tooltip>
            )}
            {after?.(ref, name)}
          </Box>
        );
      })}
    </Box>
  );
}

/* What came with a piece: where it's from first, then whatever else the app sent. Only ever text, since anyone can send it. */
export function metadataOf(state: DocqetState, f: Feedback): { name: string; value: string }[] {
  return [
    { name: "Project", value: projectName(state, f.project) },
    { name: "Address", value: f.address },
    { name: "Page", value: f.page },
    { name: "User", value: f.user },
    ...f.metadata,
  ].filter((m) => m.value);
}

export function MetadataTags({ state, feedback }: { state: DocqetState; feedback: Feedback }) {
  return (
    <Box component="dl" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, m: 0 }}>
      {metadataOf(state, feedback).map((m, i) => (
        <Tag key={i} {...m} />
      ))}
    </Box>
  );
}

/* Something that came with a piece: its name, then its value. It sits in a `dl`. */
export function Tag({ name, value }: { name: string; value: string }) {
  return (
    <Box
      sx={{
        display: "inline-flex",
        maxWidth: "100%",
        overflow: "hidden",
        fontSize: 12.5,
        lineHeight: "18px",
        border: 1,
        borderColor: "surface.borderStrong",
        borderRadius: "7px",
      }}
    >
      <Box component="dt" sx={{ flex: "none", px: 1, py: "3px", color: "text.secondary", bgcolor: "surface.accentSoft" }}>
        {name}
      </Box>
      <Box component="dd" sx={{ minWidth: 0, m: 0, px: "9px", py: "3px", fontWeight: 550, overflowWrap: "anywhere" }}>
        {value}
      </Box>
    </Box>
  );
}

/* A small square button, such as to take a piece out of its group. */
export function IconButtonTip({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip title={label}>
      <Box
        component="button"
        type="button"
        aria-label={label}
        onClick={onClick}
        sx={{
          display: "inline-grid",
          placeItems: "center",
          flex: "none",
          width: 26,
          height: 26,
          p: 0,
          color: "text.secondary",
          bgcolor: "transparent",
          border: 0,
          borderRadius: "5px",
          cursor: "pointer",
          "& svg": { fontSize: 16 },
          "&:hover": { color: "text.primary", bgcolor: "surface.accentSoft" },
        }}
      >
        {children}
      </Box>
    </Tooltip>
  );
}

/*
 * Closes feedback, or reopens it. Either takes it out of a list of the other,
 * so a toast says so and undoes it, for only what this changed. `again` is
 * for a caller with more to do once it's kept.
 */
export function useSetClosed() {
  const { change } = useFeedback();
  return (items: Feedback[], closed: boolean, again?: () => void) => {
    const changed = items.filter((f) => f.closed !== closed);
    const ids = changed.map((f) => f.id);
    const group = items.length > 1 && items.every((f) => f.group?.id === items[0].group?.id) ? items[0].group : null;
    const [what, detail] = group
      ? [`Group of ${items.length}`, group.name]
      : changed.length === 1
        ? ["Feedback", titleOf(changed[0])]
        : [`${changed.length} pieces of feedback`];
    const done = changed.length
      ? { what: `${what} ${closed ? "closed" : "reopened"}`, detail, action: { label: "Undo", run: () => void change(ids, { closed: !closed }) } }
      : undefined;
    return change(ids, { closed }, { done, ...(again ? { again } : {}) });
  };
}

/* The change that closes feedback, or reopens it when all of it is closed. */
export function useClose(items: Feedback[]) {
  const setClosed = useSetClosed();
  const closed = items.length > 0 && items.every((f) => f.closed);
  return { closed, flip: () => setClosed(items, !closed) };
}
