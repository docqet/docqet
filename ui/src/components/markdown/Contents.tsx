import { useEffect, useLayoutEffect, useState, type MouseEvent, type RefObject } from "react";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { goToHeading } from "./Markdown";

/*
 * A doc's body outlined, beside it: its headings, nested as written, each a
 * link to its place in the body. The heading being read is marked as the
 * page scrolls, and a section's own headings fold under it, opening by
 * themselves as the reader reaches them. It reads the headings the body
 * rendered (Markdown with `anchors`), so the outline and the body can't
 * disagree.
 *
 * Where there's room (WIDE, a container query on what holds both), it sits
 * beside the body and stays in sight as the page scrolls. Room means the body
 * keeps its full 72ch measure with Contents beside it: Contents doesn't take
 * a body's width from it. Where there isn't, it's folded above the body,
 * under "Contents".
 */

export const WIDE = "@container (min-width: 880px)";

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
  py: "5px",
  fontSize: 13,
  lineHeight: 1.4,
  color: "text.secondary",
  textDecoration: "none",
  overflowWrap: "anywhere",
  borderRadius: "4px",
  "&:hover": { color: "text.primary" },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 1 },
  "&.reading": { color: "primary.main", fontWeight: 600 },
};

function Entries({
  entries,
  marked,
  isOpen,
  toggle,
}: {
  entries: Entry[];
  marked: (e: Entry) => boolean;
  isOpen: (e: Entry) => boolean;
  toggle: (e: Entry) => void;
}) {
  return (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
      {entries.map((e) => {
        const opened = isOpen(e);
        return (
          <li key={e.id}>
            <Box sx={{ display: "flex", alignItems: "flex-start" }}>
              {e.children.length ? (
                <IconButton
                  size="small"
                  aria-label={`${opened ? "Close" : "Open"} ${e.text}`}
                  aria-expanded={opened}
                  onClick={() => toggle(e)}
                  sx={{ p: "3px", mt: "2px", color: "text.disabled", "&:hover": { color: "text.primary" } }}
                >
                  <ChevronRightRoundedIcon sx={{ fontSize: 18, transition: "transform 120ms ease", transform: opened ? "rotate(90deg)" : "none" }} />
                </IconButton>
              ) : (
                <Box sx={{ width: 24, flex: "none" }} />
              )}
              <Box
                component="a"
                href={`#${e.id}`}
                className={marked(e) ? "reading" : undefined}
                aria-current={marked(e) ? "location" : undefined}
                onClick={(ev: MouseEvent) => {
                  ev.preventDefault();
                  goToHeading(e.id);
                }}
                sx={linkSx}
              >
                {e.text}
              </Box>
            </Box>
            {e.children.length && opened ? (
              <Box sx={{ pl: 1.5 }}>
                <Entries entries={e.children} marked={marked} isOpen={isOpen} toggle={toggle} />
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

/* The outline of the body in `body`. */
export function Contents({ body }: { body: RefObject<HTMLElement | null> }) {
  const entries = useOutline(body);
  /* What the reader opened or closed, by heading id. */
  const [chosen, setChosen] = useState<Map<string, boolean>>(new Map());
  const reading = useReading(body, entries);
  const current = flat(entries).find((e) => e.id === reading);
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
  const marked = (e: Entry) => e === shown;
  const tree = <Entries entries={entries} marked={marked} isOpen={isOpen} toggle={toggle} />;

  return (
    <Box sx={{ order: -1, minWidth: 0, [WIDE]: { order: 0 } }}>
      <Box
        component="details"
        sx={{
          display: "block",
          pb: 1,
          borderBottom: 1,
          borderColor: "divider",
          [WIDE]: { display: "none" },
          "&[open] > summary > svg": { transform: "rotate(90deg)" },
        }}
      >
        <Box
          component="summary"
          sx={[
            titleSx,
            {
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              py: 0.5,
              cursor: "pointer",
              listStyle: "none",
              "&::-webkit-details-marker": { display: "none" },
            },
          ]}
        >
          <ChevronRightRoundedIcon sx={{ fontSize: 18, transition: "transform 120ms ease" }} />
          Contents
        </Box>
        <Box component="nav" aria-label="Contents" sx={{ mt: 0.5 }}>
          {tree}
        </Box>
      </Box>
      <Box
        component="nav"
        aria-label="Contents"
        sx={{
          display: "none",
          [WIDE]: {
            display: "block",
            position: "sticky",
            top: 16,
            maxHeight: "calc(100vh - 96px)",
            overflowY: "auto",
            pl: 1,
            borderLeft: 1,
            borderColor: "divider",
          },
        }}
      >
        <Box sx={[titleSx, { mb: 0.75, pl: "24px" }]}>Contents</Box>
        {tree}
      </Box>
    </Box>
  );
}
