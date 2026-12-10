import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import type { ResponsiveStyleValue, SystemStyleObject } from "@mui/system";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeSlug from "rehype-slug";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified, type PluggableList } from "unified";
import { capabilityTarget, featureTarget, type DocqetState, type Pick, type Target } from "../../state";
import { hljsSx } from "../code/highlight";
import { Enlarge } from "./Enlarge";
import { Mermaid } from "./Mermaid";

/*
 * Markdown, wherever the UI shows it: a doc's body (a capability's, feature's,
 * concept's, rule's, persona's, area's, mechanism's or component's) and the
 * text values in its frontmatter.
 *
 * It's the author's own embellishment, so nothing about it is assumed. It
 * may be missing, a word, or pages; with headings or none; tables, code,
 * images, task lists, or anything else GitHub-flavored Markdown has, and,
 * as on GitHub, a ```mermaid code block shows as its diagram. An image,
 * diagram, code block or table fits where it is, and opens large. Nothing
 * here reads structure out of it, and nothing that uses it should either:
 * show it as written, or, where it can't be formatted, as plain text.
 *
 * A doc's body is never part of what the doc is. What it is (its name,
 * description and frontmatter fields) shows first, and its body apart from it, as
 * more about it, under MORE_ABOUT, the same way for every type: folded in a
 * side panel (MoreAboutFold), and a section of its own on a detail page.
 *
 * - Body: a doc's body, cut short when it's long, its headings anchored when
 *   Contents outlines it.
 * - MoreAboutFold: a doc's body in a side panel, folded under MORE_ABOUT.
 * - Markdown: any Markdown, whole. What a frontmatter text value shows.
 * - InlineMarkdown: a sentence or two inside a line, such as a gap's text.
 * - Excerpt and plainText: as text alone, for a row that's a button or a
 *   tooltip, where links and blocks can't go.
 *
 * Each shows nothing when there's nothing written. Raw HTML in it isn't
 * shown, and links can't run script.
 */

/* Where links go: to a concept, to a capability or feature on the map, or, with `onPick`, as on a detail page, to its page. */
export type Go = {
  state: DocqetState;
  onConcept: (id: string) => void;
  onShow?: (target: Target) => void;
  onPick?: (pick: Pick) => void;
};

/* The doc the Markdown is from, whose file its relative links are relative to. */
export type From = { file: string; project: string; body?: string };

const has = (text: string | null | undefined): text is string => !!text?.trim();

/* ——— Links ——— */

/* A path relative to a doc's file, as the repository has it: "room.md" from "a/b/booking.md" is "a/b/room.md". */
function resolve(from: string, href: string): string {
  const parts = from.split("/").slice(0, -1);
  for (const part of href.split("#")[0].split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}

export type Link = { concept: string } | { target: Target; pick: Pick } | { href: string } | null;

/*
 * Where a link goes: another concept, a capability or rule on the canvas, a
 * web page, or nowhere this page can show. Links stay in the doc's own
 * project, whose repository its paths are relative to.
 */
export function follow(state: DocqetState, from: From, href: string): Link {
  if (/^[a-z]+:/i.test(href)) return { href };
  const file = resolve(from.file, href);
  const at = (d: { file: string; project: string }) => d.file === file && d.project === from.project;
  const concept = state.concepts.find(at);
  if (concept) return { concept: concept.id };
  const capability = state.capabilities.find(at);
  if (capability) return { target: capabilityTarget(state, capability.id), pick: { kind: "capability", id: capability.id } };
  const feature = state.features.find(at);
  if (feature) return { target: featureTarget(state, feature.id), pick: { kind: "feature", id: feature.id } };
  const rule = state.rules.find(at);
  if (rule?.capabilities.length) return { target: capabilityTarget(state, rule.capabilities[0]), pick: { kind: "capability", id: rule.capabilities[0] } };
  return null;
}

/* ——— Showing it ——— */

/* A link-looking button, for links that act inside the page: in a concept's teal, underlined faintly until hovered. */
export const linkButtonSx: SystemStyleObject<Theme> = {
  p: 0,
  font: "inherit",
  color: "concept.main",
  bgcolor: "transparent",
  border: 0,
  cursor: "pointer",
  textDecoration: "underline",
  textDecorationColor: (t) => `color-mix(in srgb, ${t.vars.palette.concept.main} 40%, transparent)`,
  textUnderlineOffset: "2px",
  "&:hover": { textDecorationColor: "currentColor" },
};

/* Code inline in text: mono, on a faint wash, in a faint box. */
export const inlineCodeSx: SystemStyleObject<Theme> = {
  px: "5px",
  py: "1px",
  fontSize: "0.86em",
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 6%, transparent)`,
  border: 1,
  borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 7%, transparent)`,
  borderRadius: "4px",
  overflowWrap: "anywhere",
};

const faintFill = (percent: number) => (t: Theme) => `color-mix(in srgb, ${t.vars.palette.text.primary} ${percent}%, transparent)`;

/*
 * Markdown as written, styled from its wrapper: headings (a few levels down,
 * so h3 is the author's h1), lists, code, tables, quotes, images, and code
 * highlighting in the theme's colors (rehype-highlight's `hljs-*` classes).
 * A long URL, path or identifier wraps rather than pushing the layout wider.
 */
/* The class on a heading just gone to, while it glows. */
const REACHED_CLASS = "reached";

/*
 * A heading just gone to: its text glows in the accent, over an underline a
 * shade darker, and both fade back to the heading as it was. Only the text,
 * not the line it's on.
 */
const reachedSx = (theme: Theme): SystemStyleObject<Theme> => {
  const accent = theme.vars?.palette.primary.main ?? theme.palette.primary.main;
  const glow = `color-mix(in srgb, ${accent} 60%, transparent)`;
  const line = `color-mix(in srgb, ${accent} 65%, black)`;
  return {
    [`& :is(h3, h4, h5, h6).${REACHED_CLASS}`]: {
      textDecorationLine: "underline",
      textDecorationThickness: "2px",
      textUnderlineOffset: "5px",
      animation: "heading-reached 1.6s ease-out forwards",
    },
    "@keyframes heading-reached": {
      "0%, 35%": { color: accent, textShadow: `0 0 14px ${glow}`, textDecorationColor: line },
      "100%": { textShadow: "0 0 14px transparent", textDecorationColor: "transparent" },
    },
  };
};

export const markdownSx: SystemStyleObject<Theme> = {
  mt: 1.25,
  minWidth: 0,
  fontSize: 13.5,
  lineHeight: 1.55,
  color: "text.primary",
  overflowWrap: "anywhere",
  "& :is(h3, h4, h5, h6)": { m: "18px 0 6px", fontWeight: 650, lineHeight: 1.35, color: "text.primary" },
  "& h3": { fontSize: "1.2em" },
  "& h4": { fontSize: "1.08em" },
  "& h5": { fontSize: "1em" },
  "& h6": { fontSize: "0.95em", color: "text.secondary" },
  "& :is(p, ul, ol, pre)": { m: "0 0 8px" },
  /* The first child (as :first-child, which emotion warns about), doubled to outweigh the headings' margin. */
  "&& > :not(* + *)": { mt: 0 },
  "& > :last-child": { mb: 0 },
  "& img": { display: "block", maxWidth: "100%", height: "auto", m: "4px 0 12px", borderRadius: "6px" },
  "& ul": { listStyle: "disc", pl: 2.5 },
  "& ol": { listStyle: "decimal", pl: 2.75 },
  "& li + li": { mt: "3px" },
  "& li::marker": { color: "text.disabled" },
  "& li > :is(ul, ol, p)": { m: "3px 0 0" },
  "& ul.contains-task-list": { listStyle: "none", pl: 0.5 },
  "& .task-list-item input": { m: "0 6px 0 0", verticalAlign: "-1px", accentColor: (t) => t.vars.palette.primary.main },
  "& strong": { fontWeight: 650 },
  "& :not(pre) > code": inlineCodeSx,
  "& pre": {
    m: "4px 0 12px",
    px: 1.75,
    py: 1.5,
    overflowX: "auto",
    fontSize: 12.5,
    lineHeight: 1.55,
    bgcolor: faintFill(4),
    border: 1,
    borderColor: "divider",
    borderRadius: "8px",
  },
  "& pre code": { fontSize: "inherit" },
  "& blockquote": { m: "0 0 8px", py: "2px", pr: 0, pl: 1.75, color: "text.secondary", borderLeft: 3, borderColor: "surface.borderStrong" },
  "& hr": { my: 2, mx: 0, border: 0, borderTop: 1, borderColor: "divider" },
  "& table": { width: "100%", borderCollapse: "collapse", fontSize: "0.93em" },
  /*
   * A cell wraps only between words, and code in it not at all, so a column is
   * never narrower than its longest word or code: a table too wide for that
   * scrolls in its box (tableBoxSx) rather than breaking `unknown-id` a letter
   * a line.
   */
  "& :is(th, td)": { px: 1.5, py: "7px", textAlign: "left", verticalAlign: "top", overflowWrap: "break-word", borderBottom: 1, borderColor: "divider" },
  "& :is(th, td) code": { whiteSpace: "nowrap" },
  "& th": { fontWeight: 650, bgcolor: faintFill(3) },
  "& tr:last-child td": { borderBottom: 0 },
  "& a": { color: "concept.main" },
  /* Links that act inside the page, not MUI's own buttons, such as a diagram's. */
  "& button:not(.MuiButtonBase-root)": linkButtonSx,
  ...hljsSx,
};

const tableBoxSx: SystemStyleObject<Theme> = { overflowX: "auto", border: 1, borderColor: "divider", borderRadius: "8px" };

type HastNode = { type: string; value?: string; tagName?: string; properties?: { className?: unknown }; children?: HastNode[] };

const textOf = (node: HastNode): string => node.value ?? node.children?.map(textOf).join("") ?? "";

/* The language a code block is written in, from its ```fence, if it says. */
function language(pre: HastNode | undefined): string | null {
  const classes = pre?.children?.find((c) => c.tagName === "code")?.properties?.className;
  const named = Array.isArray(classes) ? classes.find((c): c is string => typeof c === "string" && c.startsWith("language-")) : undefined;
  return named ? named.slice("language-".length) : null;
}

/* What's opened large (Enlarge) shows outside the Markdown, so it's styled as Markdown again, a little larger. */
function Large({ children }: { children: ReactNode }) {
  return <Box sx={[markdownSx, { mt: 0, fontSize: 15, "& pre": { m: 0, fontSize: 14 }, "& table": { fontSize: 14 } }]}>{children}</Box>;
}

/*
 * What a heading's id starts with, where its Markdown is anchored: its slug
 * as GitHub makes it, such as "about-keeping-intention-current", kept clear
 * of the page's own ids, such as "about".
 */
export const ANCHOR_PREFIX = "about-";

const plugins: PluggableList = [[rehypeHighlight, { detect: false }]];
const anchoredPlugins: PluggableList = [...plugins, [rehypeSlug, { prefix: ANCHOR_PREFIX }]];

/* How far below the top of the view a heading gone to stops: its scroll-margin-top. */
const LANDS = 16;

/*
 * Lights a heading gone to (REACHED_CLASS), so the eye finds where the page
 * landed: once the scroll ends, or at once where there's nothing to scroll.
 * Where the scroll can't take it all the way, as near the bottom, it doesn't
 * end at the heading, so it's lit when the scroll ends or after a moment,
 * whichever is first.
 */
function light(at: HTMLElement) {
  const view = at.closest<HTMLElement>("[data-view]");
  const go = () => {
    at.classList.remove(REACHED_CLASS);
    /* Read the layout, so taking the class off and putting it back plays the glow again. */
    void at.offsetWidth;
    at.classList.add(REACHED_CLASS);
    at.addEventListener("animationend", () => at.classList.remove(REACHED_CLASS), { once: true });
  };
  const there = view && Math.abs(at.getBoundingClientRect().top - view.getBoundingClientRect().top - LANDS) < 2;
  if (!view || there) return go();
  let timer = 0;
  const once = () => {
    view.removeEventListener("scrollend", once);
    clearTimeout(timer);
    go();
  };
  view.addEventListener("scrollend", once);
  timer = window.setTimeout(once, 900);
}

/* To a heading in the same Markdown, smoothly, keeping the address on it without making it a step back, and lit as it's reached. */
export function goToHeading(id: string) {
  const at = document.getElementById(id);
  if (!at) return;
  light(at);
  at.scrollIntoView({ behavior: "smooth", block: "start" });
  history.replaceState(history.state, "", `${window.location.pathname}${window.location.search}#${id}`);
}

/*
 * Any Markdown, whole. Links resolve from `from`: one to another doc opens it
 * in Docqet, one with a scheme opens in a new tab, and one Docqet can't place
 * shows as its text. Its headings sit under the heading of whatever shows it,
 * so they keep their order but start a few levels down. With `anchors`, for
 * the one place on a page a body is outlined, its headings have ids and a
 * link to one, such as `#why`, goes to it.
 */
export function Markdown({
  text,
  from,
  go,
  sx,
  anchors = false,
}: {
  text: string | null | undefined;
  from: From;
  go: Go;
  sx?: SxProps<Theme>;
  anchors?: boolean;
}) {
  if (!has(text)) return null;
  const heading =
    (Tag: "h3" | "h4" | "h5" | "h6"): Components["h1"] =>
    ({ children, className: own, id }) => (
      <Tag className={own} id={id}>
        {children}
      </Tag>
    );
  const components: Components = {
    h1: heading("h3"),
    h2: heading("h4"),
    h3: heading("h5"),
    h4: heading("h6"),
    h5: heading("h6"),
    h6: heading("h6"),
    /* Images, diagrams, code and tables each open large. */
    pre: ({ node, children }) => {
      const pre = node as HastNode | undefined;
      const lang = language(pre);
      if (lang === "mermaid") return <Mermaid source={textOf(pre!).trimEnd()} />;
      return (
        <Enlarge
          label={lang ? `Code: ${lang}` : "Code"}
          large={
            <Large>
              <pre>{children}</pre>
            </Large>
          }
        >
          <pre>{children}</pre>
        </Enlarge>
      );
    },
    img: ({ src, alt }) => {
      const at = typeof src === "string" ? src : undefined;
      return (
        <Enlarge label={alt ? `Image: ${alt}` : "Image"} picture hug large={<img src={at} alt={alt ?? ""} />}>
          <img src={at} alt={alt ?? ""} loading="lazy" />
        </Enlarge>
      );
    },
    /* A wide table scrolls inside its own box rather than the page. */
    table: ({ children }) => (
      <Enlarge
        label="Table"
        large={
          <Large>
            <Box sx={tableBoxSx}>
              <table>{children}</table>
            </Box>
          </Large>
        }
      >
        <Box sx={[tableBoxSx, { m: "4px 0 12px" }]}>
          <table>{children}</table>
        </Box>
      </Enlarge>
    ),
    a: ({ href, children }) => {
      if (anchors && href?.startsWith("#") && href.length > 1) {
        const id = ANCHOR_PREFIX + decodeURIComponent(href.slice(1));
        return (
          <a
            href={`#${id}`}
            onClick={(e) => {
              e.preventDefault();
              goToHeading(id);
            }}
          >
            {children}
          </a>
        );
      }
      const to = href ? follow(go.state, from, href) : null;
      if (!to) return <>{children}</>;
      if ("href" in to)
        return (
          <a href={to.href} target="_blank" rel="noreferrer">
            {children}
          </a>
        );
      return (
        <button type="button" onClick={() => ("concept" in to ? go.onConcept(to.concept) : go.onPick ? go.onPick(to.pick) : go.onShow?.(to.target))}>
          {children}
        </button>
      );
    },
  };
  return (
    /* markdown: a hook for a detail page's body panel, which sets it larger, at a readable width. */
    <Box className="markdown" sx={[markdownSx, reachedSx, ...(Array.isArray(sx) ? sx : [sx])]}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={anchors ? anchoredPlugins : plugins} components={components}>
        {text.trim()}
      </ReactMarkdown>
    </Box>
  );
}

/*
 * A doc's body, as written. A long one is shown up to `limit` pixels high,
 * fading out, with a button to show it all; a short one is shown whole, with
 * no button. Nothing shows when it has no body.
 */
export function Body({ from, go, limit = 520, anchors = false }: { from: From; go: Go; limit?: number; anchors?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    /* A little over the limit isn't worth a button: show it all. */
    const measure = () => setLong(el.scrollHeight > limit + 120);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el.firstElementChild ?? el);
    return () => observer.disconnect();
  }, [limit, from.body]);
  if (!has(from.body)) return null;
  const clamped = long && !open;
  /* The fade: opaque down to 72px from the bottom, then clear. Any opaque color masks the same. */
  const fade = "linear-gradient(to bottom, currentColor calc(100% - 72px), transparent)";
  return (
    /* doc-body: a hook for a detail page's About tab, which sets the body as a document. */
    <Box className="doc-body" sx={{ minWidth: 0 }}>
      <Box
        ref={ref}
        sx={[{ minWidth: 0 }, clamped && { overflow: "hidden", WebkitMaskImage: fade, maskImage: fade }]}
        style={clamped ? { maxHeight: limit } : undefined}
      >
        <Markdown text={from.body} from={from} go={go} anchors={anchors} />
      </Box>
      {long ? (
        <Box
          component="button"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          sx={{
            mt: 0.75,
            px: 0,
            py: 0.5,
            font: "inherit",
            fontSize: 13,
            fontWeight: 600,
            color: "primary.main",
            cursor: "pointer",
            bgcolor: "transparent",
            border: 0,
            "&:hover": { textDecoration: "underline" },
          }}
        >
          {open ? "Show less" : "Show all"}
        </Box>
      ) : null}
    </Box>
  );
}

/* What a doc's body is shown under, wherever it's shown. */
export const MORE_ABOUT = "More about it";

/* In a side panel: a doc's body, folded under MORE_ABOUT until opened, its heading in the accent with a chevron that turns as it opens. Nothing when it has none. */
export function MoreAboutFold({ from, go, limit = 360 }: { from: From; go: Go; limit?: number }) {
  if (!has(from.body)) return null;
  return (
    <Box component="details" sx={{ mt: 1.25, "&[open] > summary > svg": { transform: "rotate(180deg)" } }}>
      <Box
        component="summary"
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "2px",
          width: "fit-content",
          fontSize: 12.5,
          fontWeight: 600,
          color: "primary.main",
          listStyle: "none",
          cursor: "pointer",
          userSelect: "none",
          "&::-webkit-details-marker": { display: "none" },
          "&:hover": { textDecoration: "underline" },
          "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2, borderRadius: "4px" },
        }}
      >
        {MORE_ABOUT}
        <ExpandMoreRoundedIcon sx={{ fontSize: 18, transition: "transform 120ms ease" }} />
      </Box>
      <Body from={from} go={go} limit={limit} />
    </Box>
  );
}

/* A sentence or two, inline: code, bold and italics, with no paragraph around it. Links show as their text. */
export function InlineMarkdown({ text }: { text: string | null | undefined }) {
  if (!has(text)) return null;
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ p: ({ children }) => <>{children}</>, a: ({ children }) => <>{children}</> }}>
      {text.trim()}
    </ReactMarkdown>
  );
}

/* How many headings it has, to say whether it's worth outlining. */
export function headingCount(markdown: string | null | undefined): number {
  if (!has(markdown)) return 0;
  return (parser.parse(markdown) as MdNode).children?.filter((n) => n.type === "heading").length ?? 0;
}

/* ——— As text alone ——— */

type MdNode = { type: string; value?: string; children?: MdNode[] };

const parser = unified().use(remarkParse).use(remarkGfm);
/* Where words from one block end and the next begin. */
const BREAKS = new Set(["paragraph", "heading", "tableCell", "break", "listItem", "blockquote"]);

/*
 * Its words, with no Markdown: for a tooltip or anywhere else only text can
 * go. Code blocks, images and raw HTML are left out.
 */
export function plainText(markdown: string | null | undefined): string {
  if (!has(markdown)) return "";
  const out: string[] = [];
  const walk = (node: MdNode) => {
    if (node.type === "code" || node.type === "html" || node.type === "image") return;
    if (node.type === "text" || node.type === "inlineCode") out.push(node.value ?? "");
    node.children?.forEach(walk);
    if (BREAKS.has(node.type)) out.push(" ");
  };
  walk(parser.parse(markdown) as MdNode);
  return out.join("").replace(/\s+/g, " ").trim();
}

/* Its first `lines` lines, as text alone, for a row that's a button and so can't hold links. `lines` can differ by breakpoint, `{ xs: 3, sm: 1 }`. */
export function Excerpt({ text, lines = 2, className }: { text: string | null | undefined; lines?: ResponsiveStyleValue<number>; className?: string }) {
  const words = plainText(text);
  if (!words) return null;
  return (
    <Box
      component="span"
      className={className}
      sx={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden", overflowWrap: "anywhere" }}
    >
      {words}
    </Box>
  );
}
