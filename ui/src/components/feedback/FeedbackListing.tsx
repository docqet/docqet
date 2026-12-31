// docqet:implements capability:view-feedback
import { useState, type ReactNode } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import BugReportOutlinedIcon from "@mui/icons-material/BugReportOutlined";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Popover from "@mui/material/Popover";
import Skeleton from "@mui/material/Skeleton";
import Tooltip from "@mui/material/Tooltip";
import { KindIcon, ellipsisSx } from "../indexParts";
import { Listing, type ListFilter, type ListOrder, type ListGroup } from "../list/Listing";
import { nameOf } from "../peek/PeekBody";
import { ReadError, useDelayed } from "../ReadFallback";
import { feedbackGroupHref, feedbackHref } from "../../routes";
import { projectName, projectsChosen, type DocqetState } from "../../state";
import type { Feedback } from "../../services/docqet/feedback";
import type { Toast } from "../toasts/Toasts";
import { docAt, useFeedback, type Changing } from "./data";
import { CameWith } from "./Came";
import { DeleteFeedback } from "./DeleteFeedback";
import { GroupForm } from "./GroupForm";
import { Closed, IconButtonTip, TypeIcon, TypeMenu, When, typeOf, useSetClosed } from "./parts";
import { TYPE_IDS, cameWith, docsIn, errorName, mix, reach, stands, titleOf, users, whereOf, type Entry } from "./pieces";
import { TieToDoc } from "./TieToDoc";

const NONE = "none";
const clampSx = { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } as const;

/*
 * Feedback, newest first: a group as one row, with how many users it's from,
 * opening to what's in it, and a piece as its summary, with a line of its
 * words, or its words alone. With `sorting` it's the whole list, whose rows
 * are selected to sort several at once; without, it's what's about `about`,
 * the doc whose page it's on.
 */
export function FeedbackListing({ state, entries, sorting = false, about }: { state: DocqetState; entries: Entry[]; sorting?: boolean; about?: string }) {
  const { change } = useFeedback();
  const [expanded, setExpanded] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const flip = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const refs = docsIn(entries.flatMap((e) => e.items));
  const projects = projectsChosen(state).map((p) => p.id);
  const nameOfRef = (ref: string) => {
    const at = docAt(state, ref);
    return at ? nameOf(state, at) : ref;
  };
  const filters: ListFilter<Entry>[] = [
    {
      id: "state",
      label: "State",
      values: ["open", "closed"],
      fallback: "open",
      name: (v) => (v === "open" ? "Open" : "Closed"),
      of: (e) => [...new Set(e.items.map((f) => (f.closed ? "closed" : "open")))],
    },
    {
      id: "type",
      label: "Type",
      values: TYPE_IDS.map((t) => t ?? NONE),
      name: (v) => typeOf(TYPE_IDS.find((t) => t === v) ?? null).name,
      of: (e) => e.items.map((f) => f.type ?? NONE),
    },
    ...(sorting
      ? [
          {
            id: "about",
            label: "About",
            values: [NONE, ...refs],
            name: (v: string) => (v === NONE ? "Not about a doc yet" : nameOfRef(v)),
            of: (e: Entry) => e.items.flatMap((f) => (f.docs.length ? f.docs : [NONE])),
          },
        ]
      : []),
    ...(entries.some((e) => e.items.some((f) => cameWith(f).length))
      ? [
          {
            id: "with",
            label: "Came with",
            values: ["error", "email"],
            name: (v: string) => (v === "error" ? "An error’s details" : "Can be emailed"),
            of: (e: Entry) => e.items.flatMap(cameWith),
          },
        ]
      : []),
    ...(entries.some((e) => e.items.some((f) => f.from === "team"))
      ? [
          {
            id: "by",
            label: "Said by",
            values: ["user", "team"],
            name: (v: string) => (v === "team" ? "The team" : "Users"),
            of: (e: Entry) => e.items.map((f) => f.from),
          },
        ]
      : []),
    ...(sorting && projects.length > 1
      ? [{ id: "from", label: "Project", values: projects, name: (v: string) => projectName(state, v), of: (e: Entry) => e.items.map((f) => f.project) }]
      : []),
  ];
  const orders: ListOrder<Entry, ListGroup<Entry>>[] = [
    { id: "newest", name: "Newest" },
    { id: "users", name: "Most users", sort: (a, b) => reach(b.items) - reach(a.items) },
  ];

  return (
    <Listing
      rows={entries}
      rowKey={(e) => e.id}
      href={(e) => (e.group ? feedbackGroupHref(e.id) : feedbackHref(e.id))}
      of={{ one: "piece of feedback", many: "feedback", none: "No feedback matches." }}
      title={null}
      name={sorting ? undefined : "feedback"}
      search={(e) => [e.group?.name, ...e.items.flatMap((f) => [f.summary, f.words, f.error?.message])].join(" ")}
      filters={filters}
      orders={orders}
      leadWidth={sorting ? 64 : 30}
      over={(shown) => {
        /* Only what the search and filters leave, so nothing out of sight is changed. */
        const chosen = shown.filter((e) => selected.includes(e.id));
        return chosen.length ? <Selected state={state} chosen={chosen} onClear={() => setSelected([])} /> : null;
      }}
      empty="Nobody has given any feedback yet."
      item={(e) => {
        const [first] = e.items;
        const closed = e.items.every((f) => f.closed);
        const open = expanded.includes(e.id);
        const title = e.group ? e.group.name : titleOf(first);
        return {
          lead: (
            <>
              {sorting ? (
                <Checkbox
                  size="small"
                  checked={selected.includes(e.id)}
                  onChange={() => setSelected(flip(selected, e.id))}
                  slotProps={{ input: { "aria-label": `Select ${title}` } }}
                  sx={{ p: 0.25, ml: -0.25, mr: 1, "& svg": { fontSize: 19 } }}
                />
              ) : null}
              {e.group ? (
                <Tooltip title={open ? "Hide what’s in the group" : "Show what’s in the group"}>
                  <Box
                    component="button"
                    type="button"
                    aria-expanded={open}
                    aria-label={`What’s in ${title}`}
                    onClick={() => setExpanded(flip(expanded, e.id))}
                    sx={[leadButtonSx, { color: "primary.main" }]}
                  >
                    <LayersOutlinedIcon sx={{ fontSize: 19 }} />
                  </Box>
                </Tooltip>
              ) : (
                <TypeMenu value={first.type} onPick={(type) => change([first.id], { type })}>
                  {(menu) => (
                    <Tooltip title={`${typeOf(first.type).name}. Change its type`}>
                      <Box component="button" type="button" aria-label={`Type: ${typeOf(first.type).name}. Change it`} {...menu} sx={leadButtonSx}>
                        <TypeIcon type={first.type} size={19} />
                      </Box>
                    </Tooltip>
                  )}
                </TypeMenu>
              )}
            </>
          ),
          title: (
            <Box component="span" sx={[clampSx, { fontWeight: e.group || first.summary ? 600 : 500 }, closed ? { color: "text.secondary" } : {}]}>
              {title}
            </Box>
          ),
          tags: closed ? <Closed /> : null,
          body:
            !e.group && first.summary ? (
              <Box component="span" sx={[ellipsisSx, { display: "block" }]}>
                {first.words}
              </Box>
            ) : null,
          meta: <Meta state={state} entry={e} about={about} />,
          figure: <When at={first.givenAt} />,
          under: e.group && open ? <Within items={e.items} /> : null,
        };
      }}
    />
  );
}

/* A row's quiet line: for a group, who it's from and how it stands; for a piece, its type and page; then what it's about. */
function Meta({ state, entry: e, about }: { state: DocqetState; entry: Entry; about?: string }) {
  const [first] = e.items;
  const docs = docsIn(e.items);
  const others = docs.filter((ref) => ref !== about).flatMap((ref) => docAt(state, ref) ?? []);
  const parts: ReactNode[] = e.group
    ? [
        <strong key="users">{users(e.items)}</strong>,
        mix(e.items),
        /* Only where they don't all stand the same: all open is the usual, and all closed is tagged. */
        ...(e.items.some((f) => f.closed) && e.items.some((f) => !f.closed) ? [stands(e.items)] : []),
      ]
    : [typeOf(first.type).name, whereOf(first)];
  return (
    <Box
      component="span"
      sx={{ display: "inline-flex", gap: 2, maxWidth: "100%", color: "text.secondary", "& strong": { fontWeight: 600, color: "text.primary" } }}
    >
      {parts.map((p, i) => (
        <span key={i}>{p}</span>
      ))}
      {docs.length ? (
        others.map((at) => (
          <Box component="span" key={`${at.kind}:${at.id}`} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, minWidth: 0 }}>
            <KindIcon kind={at.kind} size={14} />
            <Box component="span" sx={ellipsisSx}>
              {nameOf(state, at)}
            </Box>
          </Box>
        ))
      ) : (
        <span>Not about a doc yet</span>
      )}
      {!e.group && first.error ? (
        <CameWith icon={<BugReportOutlinedIcon />}>{first.error.message || first.error.stack ? "Error" : errorName(first.error)}</CameWith>
      ) : null}
      {!e.group && first.canBeEmailed ? <CameWith icon={<MailOutlineRoundedIcon />}>Can be emailed</CameWith> : null}
      {!e.group && first.files.length ? <CameWith icon={<AttachFileRoundedIcon />}>{first.files.length} attached</CameWith> : null}
    </Box>
  );
}

/* What's in a group, each piece a link, with a way out of it. */
export function Within({ items }: { items: Feedback[] }) {
  const { all, change } = useFeedback();
  /* It leaves the list, so a toast says so. It can go back unless that ended the group, which takes two. */
  const takeOut = (f: Feedback) => {
    const group = f.group!;
    const stays = all.filter((x) => x.group?.id === group.id).length > 2;
    const action = stays ? { label: "Undo", run: () => void change([f.id], { group: group.id }) } : undefined;
    void change([f.id], { group: null }, { done: { what: "Feedback taken out of its group", detail: titleOf(f), action } });
  };
  return (
    <Box component="ul" aria-label="In this group" sx={{ mt: 1 }}>
      {items.map((f) => (
        <Box
          component="li"
          key={f.id}
          sx={{ display: "flex", alignItems: "flex-start", gap: 1.25, py: 1, fontSize: 13.5, borderTop: 1, borderColor: "divider" }}
        >
          <Box component="span" sx={{ display: "inline-flex", pt: "2px" }}>
            <TypeIcon type={f.type} size={16} named />
          </Box>
          <Box
            component="a"
            href={feedbackHref(f.id)}
            sx={{ flex: 1, minWidth: 0, color: f.closed ? "text.secondary" : "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }}
          >
            <Box component="span" sx={clampSx}>
              {titleOf(f)}
            </Box>
          </Box>
          {f.closed ? <Closed /> : null}
          <When at={f.givenAt} />
          <IconButtonTip label="Take out of the group" onClick={() => takeOut(f)}>
            <CloseRoundedIcon />
          </IconButtonTip>
        </Box>
      ))}
    </Box>
  );
}

/* What can be done with the rows selected, all at once. Each, once it's kept, clears the selection. */
function Selected({ state, chosen, onClear }: { state: DocqetState; chosen: Entry[]; onClear: () => void }) {
  const { change } = useFeedback();
  const setClosed = useSetClosed();
  const [open, setOpen] = useState<{ what: "group" | "doc"; anchor: HTMLElement } | null>(null);
  const items = chosen.flatMap((e) => e.items);
  const ids = items.map((f) => f.id);
  /* Only several say so in a toast: one shows it in its row. */
  const apply = async (what: Changing, done: Toast) => {
    setOpen(null);
    if (await change(ids, what, { done: ids.length > 1 ? done : undefined, again: () => void apply(what, done) })) onClear();
  };
  const close = async () => {
    if (await setClosed(items, true, () => void close())) onClear();
  };
  const setType = (type: Feedback["type"]) => {
    const was = new Map(items.map((f) => [f.id, f.type]));
    void apply(
      { type },
      {
        what: type ? `${ids.length} pieces of feedback set to ${typeOf(type).name}` : `${ids.length} pieces of feedback have no type now`,
        action: { label: "Undo", run: () => void change(ids, (f) => ({ type: was.get(f.id) ?? null })) },
      },
    );
  };
  const tie = (ref: string) => {
    const added = items.filter((f) => !f.docs.includes(ref)).map((f) => f.id);
    const at = docAt(state, ref);
    void apply((f) => ({ docs: [...new Set([...f.docs, ref])] }), {
      what: `${ids.length} pieces of feedback tied to a doc`,
      detail: at ? nameOf(state, at) : ref,
      action: { label: "Undo", run: () => void change(added, (f) => ({ docs: f.docs.filter((d) => d !== ref) })) },
    });
  };
  return (
    <Box
      role="region"
      aria-label="Selected feedback"
      sx={{
        position: "sticky",
        top: 8,
        zIndex: 4,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 1,
        mb: 1.5,
        px: 1.75,
        py: 1,
        border: 1,
        borderColor: "primary.main",
        borderRadius: "10px",
        bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 12%, ${t.vars.palette.background.paper})`,
      }}
    >
      <Box component="strong" sx={{ mr: 0.75, fontSize: 14, fontWeight: 600 }}>
        {chosen.length} selected
      </Box>
      <Button
        size="small"
        variant="contained"
        startIcon={<LayersOutlinedIcon />}
        aria-haspopup="dialog"
        onClick={(e) => setOpen({ what: "group", anchor: e.currentTarget })}
      >
        Group
      </Button>
      <TypeMenu onPick={setType}>
        {(menu) => (
          <Button size="small" variant="outlined" {...menu}>
            Set type
          </Button>
        )}
      </TypeMenu>
      <Button size="small" variant="outlined" aria-haspopup="dialog" onClick={(e) => setOpen({ what: "doc", anchor: e.currentTarget })}>
        Tie to a doc
      </Button>
      <Button size="small" variant="outlined" onClick={() => void close()}>
        Close feedback
      </Button>
      <DeleteFeedback items={items} onDeleted={onClear} />
      <Button size="small" onClick={onClear} sx={{ ml: "auto" }}>
        Clear
      </Button>
      <Popover
        open={open !== null}
        anchorEl={open?.anchor}
        onClose={() => setOpen(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ paper: { "aria-label": open?.what === "doc" ? "Tie to a doc" : "Group", sx: { mt: 0.75, p: 1.75, width: 340 } } }}
      >
        {open?.what === "doc" ? (
          <TieToDoc state={state} autoFocus onPick={tie} />
        ) : (
          <GroupForm
            chosen={chosen}
            onDone={(grouped) => {
              setOpen(null);
              if (grouped) onClear();
            }}
          />
        )}
      </Popover>
    </Box>
  );
}

/* What stands in for feedback until it's read, or says that it couldn't be. */
export function FeedbackPending() {
  const { error, retry } = useFeedback();
  const slow = useDelayed(!error);
  if (error) return <ReadError what="the feedback" onRetry={retry} error={error} />;
  return (
    <Box aria-busy="true" sx={{ display: "grid", gap: 1, visibility: slow ? "visible" : "hidden" }}>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} variant="rounded" height={64} />
      ))}
    </Box>
  );
}

const leadButtonSx = {
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  width: 26,
  height: 26,
  p: 0,
  my: "-3px",
  color: "inherit",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "5px",
  cursor: "pointer",
  "&:hover": { bgcolor: "surface.accentSoft" },
} as const;
