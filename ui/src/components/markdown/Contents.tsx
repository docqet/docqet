import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type MouseEvent, type RefObject } from "react";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import TocRoundedIcon from "@mui/icons-material/TocRounded";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Popover from "@mui/material/Popover";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { goToHeading } from "./Markdown";

/*
 * A doc's body outlined: its headings, nested as written, each a link to its
 * place in the body. It reads the headings the body rendered (Markdown with
 * `anchors`), so the outline and the body can't disagree.
 *
 * Closed, it's one small button at the body's top right, which stays in
 * sight as the page scrolls, a ring around it showing how far through the
 * headings the reader is. Opened, the outline lies over the body from there:
 * the heading being read marked, a section's own headings folded under it
 * until it's reached or opened, and, on a long one, a filter, and no taller
 * than the window, scrolling inside. A short body loses no room to it, and a
 * long one is outlined whole.
 *
 * Where the container has room beside the body's measure (GUTTER), the
 * button sits there and covers nothing. Where it hasn't, it lies over the
 * ends of the lines, mostly see-through so they can still be read, and
 * solid when pointed at, focused or open.
 */

/* The body's 72ch measure at 15px, the button and the gap between: past this, the button sits beside the text. */
const GUTTER = "@container (min-width: 720px)";

/* Past this many headings, the outline can be filtered. */
const FILTERED = 12;

type Entry = { id: string; text: string; children: Entry[]; parent: Entry | null };

const LEVELS = ["H3", "H4", "H5", "H6"];

/* The body's anchored headings, as a tree: each under the nearest heading above it of a higher level. */
function outline(body: HTMLElement): Entry[] {
  const roots: Entry[] = [];
  const stack: { level: number; entry: Entry }[] = [];
  body.querySelectorAll<HTMLElement>(":is(h3, h4, h5, h6)[id]").forEach((h) => {
    const level = LEVELS.indexOf(h.tagName);
    while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
    const parent = stack.length ? stack[stack.length - 1].entry : null;
    const entry: Entry = { id: h.id, text: h.textContent?.trim() ?? "", children: [], parent };
    (parent ? parent.children : roots).push(entry);
    stack.push({ level, entry });
  });
  return roots;
}

const flat = (entries: Entry[]): Entry[] => entries.flatMap((e) => [e, ...flat(e.children)]);

/* The entries whose heading has `query` in it, each under the headings it's under, so it keeps its place. */
function matching(entries: Entry[], query: string): Entry[] {
  return entries.flatMap((e) => {
    const children = matching(e.children, query);
    return e.text.toLowerCase().includes(query) || children.length ? [{ ...e, children }] : [];
  });
}

/* How far below the top of the view a heading counts as reached: past the margin a heading scrolled to sits at. */
const REACHED = 32;

/*
 * The heading being read: the last one scrolled to the top of the view, or,
 * at the bottom, the last, which may never reach the top. None, above the
 * first.
 */
function useReading(body: RefObject<HTMLElement | null>, entries: Entry[]): string | null {
  const [reading, setReading] = useState<string | null>(null);
  useEffect(() => {
    const view = body.current?.closest<HTMLElement>("[data-view]");
    const all = flat(entries);
    if (!view || !all.length) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const top = view.getBoundingClientRect().top + REACHED;
      const atBottom = view.scrollTop + view.clientHeight >= view.scrollHeight - 2;
      let at: string | null = null;
      for (const e of all) {
        const h = document.getElementById(e.id);
        if (h && h.getBoundingClientRect().top <= top) at = e.id;
      }
      if (atBottom && view.scrollTop > 0) at = all[all.length - 1].id;
      setReading(at);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(measure);
    };
    measure();
    view.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      view.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [body, entries]);
  return reading;
}

const ancestors = (e: Entry | undefined): Entry[] => (e?.parent ? [e.parent, ...ancestors(e.parent)] : []);

const linkSx: SystemStyleObject<Theme> = {
  flex: 1,
  minWidth: 0,
  py: "6px",
  px: 0.75,
  fontSize: 13.5,
  lineHeight: 1.4,
  color: "text.secondary",
  textDecoration: "none",
  overflowWrap: "anywhere",
  borderRadius: "5px",
  "&:hover": { color: "text.primary", bgcolor: "action.hover" },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: -2 },
  "&.reading": { color: "primary.main", fontWeight: 600, bgcolor: "surface.accentSoft" },
};

/*
 * Entries as a tree. Without `toggle`, as while filtering, every one is
 * open and none folds.
 */
function Entries({
  entries,
  marked,
  isOpen,
  toggle,
  onGo,
}: {
  entries: Entry[];
  marked: (e: Entry) => boolean;
  isOpen: (e: Entry) => boolean;
  toggle?: (e: Entry) => void;
  onGo: (e: Entry) => void;
}) {
  /* Room for a chevron only in a list where some heading folds. */
  const folds = !!toggle && entries.some((e) => e.children.length);
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
      {entries.map((e) => {
        const opened = !toggle || isOpen(e);
        return (
          <li key={e.id}>
            <Box sx={{ display: "flex", alignItems: "flex-start" }}>
              {e.children.length && toggle ? (
                <IconButton
                  size="small"
                  aria-label={`${opened ? "Close" : "Open"} ${e.text}`}
                  aria-expanded={opened}
                  onClick={() => toggle(e)}
                  sx={{ p: "3px", mt: "3px", color: "text.disabled", "&:hover": { color: "text.primary" } }}
                >
                  <ChevronRightRoundedIcon sx={{ fontSize: 18, transition: "transform 120ms ease", transform: opened ? "rotate(90deg)" : "none" }} />
                </IconButton>
              ) : folds ? (
                <Box sx={{ width: 24, flex: "none" }} />
              ) : null}
              <Box
                component="a"
                href={`#${e.id}`}
                className={marked(e) ? "reading" : undefined}
                aria-current={marked(e) ? "location" : undefined}
                onClick={(ev: MouseEvent) => {
                  ev.preventDefault();
                  onGo(e);
                }}
                sx={linkSx}
              >
                {e.text}
              </Box>
            </Box>
            {e.children.length && opened ? (
              <Box sx={{ pl: folds ? 3 : 1.5 }}>
                <Entries entries={e.children} marked={marked} isOpen={isOpen} toggle={toggle} onGo={onGo} />
              </Box>
            ) : null}
          </li>
        );
      })}
    </Box>
  );
}

const titleSx: SystemStyleObject<Theme> = {
  fontSize: 11.5,
  fontWeight: 650,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: "text.secondary",
};

/* The body's outline, read when it's shown and again whenever what's rendered in it changes. */
function useOutline(body: RefObject<HTMLElement | null>): Entry[] {
  const [entries, setEntries] = useState<Entry[]>([]);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const read = () => setEntries(outline(el));
    read();
    const observer = new MutationObserver(read);
    observer.observe(el, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [body]);
  return entries;
}

/* How far through the headings the reader is, drawn round the button's edge. */
function Progress({ of }: { of: number }) {
  return (
    <Box
      component="svg"
      viewBox="0 0 36 36"
      aria-hidden
      sx={{ position: "absolute", inset: -1, width: "calc(100% + 2px)", height: "calc(100% + 2px)", color: "primary.main", pointerEvents: "none" }}
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="9.5"
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeDasharray={`${of} 1`}
        style={{ transition: "stroke-dasharray 200ms ease" }}
      />
    </Box>
  );
}

/*
 * The outline of the body in `body`: a button to put after it, in the flex
 * column the body is in, which is the container GUTTER measures. It's shown
 * first, at the body's top. After the body, the body is in the page by the
 * time Contents reads its headings.
 */
export function Contents({ body }: { body: RefObject<HTMLElement | null> }) {
  const entries = useOutline(body);
  /* What the reader opened or closed, by heading id. */
  const [chosen, setChosen] = useState<Map<string, boolean>>(new Map());
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [query, setQuery] = useState("");
  const list = useRef<HTMLElement>(null);
  /*
   * The heading chosen, gone to once the popover has closed: closing puts
   * focus back on the button, which would stop a scroll already under way.
   */
  const chosenHeading = useRef<string | null>(null);
  const reading = useReading(body, entries);
  const all = flat(entries);
  const current = all.find((e) => e.id === reading);
  const reached = ancestors(current);
  if (!entries.length) return null;

  /*
   * Open as the reader left it, or else when the section being read is
   * under it, or when it's the one heading the body is under, so the
   * outline doesn't start as a single line.
   */
  const isOpen = (e: Entry) => chosen.get(e.id) ?? (reached.includes(e) || (entries.length === 1 && e === entries[0]));
  const toggle = (e: Entry) => setChosen((was) => new Map(was).set(e.id, !isOpen(e)));
  /* The heading being read, or, where it's folded away, the nearest one showing that it's under. */
  const shown = [current, ...reached].find((e) => e && ancestors(e).every(isOpen));
  const filter = query.trim().toLowerCase();
  /* Filtered, the heading being read is marked wherever it shows, since nothing is folded. */
  const marked = (e: Entry) => e.id === (filter ? current : shown)?.id;
  const found = filter ? matching(entries, filter) : entries;
  const at = current ? all.indexOf(current) + 1 : 0;
  const where = current ? `${at} of ${all.length}` : `${all.length} headings`;

  const close = () => setAnchor(null);
  const go = (e: Entry) => {
    chosenHeading.current = e.id;
    close();
  };
  const closed = () => {
    setQuery("");
    if (chosenHeading.current) goToHeading(chosenHeading.current);
    chosenHeading.current = null;
  };

  return (
    /* No height of its own, so it takes no room from the body, and sticky, so the button stays as the body scrolls. */
    <Box sx={{ order: -1, position: "sticky", top: 16, height: 0, zIndex: 2 }}>
      <Tooltip title={current ? `Contents: ${current.text}` : "Contents"} placement="left">
        <IconButton
          aria-label={`Contents, ${where}`}
          aria-haspopup="dialog"
          aria-expanded={anchor ? true : undefined}
          onClick={(ev) => setAnchor(ev.currentTarget)}
          sx={{
            position: "absolute",
            top: 0,
            right: 0,
            width: 36,
            height: 36,
            border: 1,
            borderColor: "surface.borderStrong",
            borderRadius: "10px",
            bgcolor: "background.paper",
            color: "text.secondary",
            opacity: 0.4,
            transition: "opacity 120ms ease",
            "&:hover, &:focus-visible, &[aria-expanded='true']": { opacity: 1, color: "text.primary", bgcolor: "background.paper" },
            [GUTTER]: { opacity: 1 },
          }}
        >
          <Progress of={all.length ? at / all.length : 0} />
          <TocRoundedIcon sx={{ fontSize: 19 }} />
        </IconButton>
      </Tooltip>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: "top", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        marginThreshold={16}
        slotProps={{
          paper: { sx: { width: 280, maxHeight: "calc(100vh - 32px)", display: "flex", flexDirection: "column" } },
          transition: {
            /* Opened, the heading being read is in sight in the list, however far down it is. */
            onEntered: () => list.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" }),
            onExited: closed,
          },
        }}
      >
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, px: 1.5, pt: 1.25, pb: 0.75 }}>
          <Box component="h2" sx={[titleSx, { m: 0 }]}>
            Contents
          </Box>
          <Box sx={{ fontSize: 12, color: "text.disabled" }}>{where}</Box>
        </Box>
        {all.length > FILTERED ? (
          <Box
            component="label"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.75,
              mx: 1.25,
              mb: 1,
              py: 0.625,
              px: 1.25,
              border: 1,
              borderColor: "surface.borderStrong",
              borderRadius: "8px",
              "&:focus-within": { borderColor: "primary.main" },
            }}
          >
            <SearchRoundedIcon sx={{ fontSize: 17, color: "text.secondary" }} />
            <Box
              component="input"
              type="search"
              autoFocus
              value={query}
              placeholder="Filter headings"
              aria-label="Filter headings"
              onChange={(e: ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
              sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, bgcolor: "transparent", color: "text.primary", font: "inherit", fontSize: 13.5 }}
            />
          </Box>
        ) : null}
        <Box component="nav" ref={list} aria-label="Contents" sx={{ overflowY: "auto", px: 0.75, pb: 1 }}>
          {found.length ? (
            <Entries entries={found} marked={marked} isOpen={isOpen} toggle={filter ? undefined : toggle} onGo={go} />
          ) : (
            <Box sx={{ px: 1, py: 0.75, fontSize: 13, color: "text.secondary" }}>No heading has “{query.trim()}” in it.</Box>
          )}
        </Box>
      </Popover>
    </Box>
  );
}
