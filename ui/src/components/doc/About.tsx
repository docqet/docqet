import { useRef, type ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { Facets, facets } from "../Fields";
import { Contents } from "../markdown/Contents";
import { Body, headingCount, type From } from "../markdown/Markdown";
import { ProjectIcon } from "../shell/ProductPicker";
import { projectName, type Doc, type DocqetState, type Written } from "../../state";
import { Empty } from "../shell/layout";
import { Crumb, type DocGo } from "./DocPage";

/* Several sources, a column each, to compare. */
const sourcesSx: SystemStyleObject<Theme> = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))",
  gap: 2.5,
};

/*
 * A source's column, or a body on its own: its parts one under another, and
 * the body set as a document at a readable width, out of any card, with room
 * between its sections so its headings read as the doc's own outline.
 */
const sourceSx: SystemStyleObject<Theme> = {
  display: "grid",
  gap: 1.5,
  minWidth: 0,
  "& > .doc-body .markdown": {
    maxWidth: "72ch",
    mt: 0,
    fontSize: 15,
    lineHeight: 1.7,
    "& :is(p, ul, ol, pre, blockquote, table)": { mb: 1.75 },
    "& :is(h3, h4, h5, h6)": { mt: 3.5, mb: 1, letterSpacing: "-0.01em" },
    /* A body that opens with a heading starts at the top, not a section's gap below it. */
    "& > :is(h3, h4, h5, h6):not(* + *)": { mt: 0 },
    "& h3": { fontSize: "1.25em", fontWeight: 700 },
    "& h4": { fontSize: "1.1em" },
    "& li + li": { mt: 0.75 },
    /* A heading scrolled to from Contents sits a little below the top, not against it. */
    "& :is(h3, h4, h5, h6)[id]": { scrollMarginTop: 16 },
  },
};

/* Above a body, where several projects write one: the project that writes it. */
export function SourceFrom({ state, from }: { state: DocqetState; from: Written }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        gap: "6px 14px",
        pb: 1,
        fontSize: 13,
        fontWeight: 650,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <Crumb icon={<ProjectIcon size={14} />}>{projectName(state, from.project)}</Crumb>
    </Box>
  );
}

export const hasBody = (doc: Doc) => doc.from.some((f) => f.body.trim());

/* On a tab of its own, a body is shown nearly whole: only a very long one is cut short. */
export const BODY_LIMIT = 2400;

/* A body with at least this many headings is outlined. */
const OUTLINED = 2;

/*
 * One body, outlined in Contents when it has headings enough to find your
 * way by: a button at its top right that opens the outline over it.
 * Outlined, it's shown whole, since Contents is how a long one is read, and
 * its headings are anchored, so a section has an address.
 */
function OneBody({ from, go }: { from: From; go: DocGo }) {
  const body = useRef<HTMLDivElement>(null);
  if (headingCount(from.body) < OUTLINED)
    return (
      <Box sx={[sourceSx, { maxWidth: 820 }]}>
        <Body from={from} go={go} limit={BODY_LIMIT} />
      </Box>
    );
  return (
    /*
     * Contents comes after the body, so the body is there when Contents
     * reads its headings, and is shown first, at its top.
     */
    <Box sx={{ containerType: "inline-size", display: "flex", flexDirection: "column" }}>
      <Box ref={body} sx={sourceSx}>
        <Body from={from} go={go} limit={Infinity} anchors />
      </Box>
      <Contents body={body} />
    </Box>
  );
}

/*
 * A doc's body, as written, or, where other projects contribute to it, its
 * declaration's and each contribution's side by side, each headed by the
 * project that writes it, even when only a contribution has one. Side by
 * side, they aren't outlined: their headings could share ids.
 */
export function Bodies({ doc, ...go }: DocGo & { doc: Doc }) {
  const written = doc.from.filter((f) => f.body.trim());
  if (!written.length) return null;
  if (written.length === 1 && written[0] === doc.from[0]) return <OneBody from={written[0]} go={go} />;
  return (
    <Box sx={sourcesSx}>
      {written.map((f, i) => (
        <Box key={i} sx={sourceSx}>
          <SourceFrom state={go.state} from={f} />
          <Body from={f} go={go} limit={BODY_LIMIT} />
        </Box>
      ))}
    </Box>
  );
}

/* The tab About is on, first on every doc page. */
export const ABOUT_TAB = { id: "about", label: "About" } as const;

/* What its declaration writes, whose fields are the doc's: contributions have only a body. */
const declaration = (doc: Doc): Written => doc.from[0] ?? doc;

/* Whether About would say nothing more than the header: no fields by its type, and no body. */
export const aboutIsEmpty = (kind: string, doc: Doc, go: DocGo) => !hasBody(doc) && !facets(kind, declaration(doc), go).length;

/*
 * The tab a doc's page lands on: About, unless it would say nothing more
 * than the header, and then the tab after it, so the first thing seen is
 * never "nothing more is written". About stays first, for anyone looking.
 */
export const landingTab = (tabs: { id: string }[], aboutEmpty: boolean) => (aboutEmpty && tabs.length > 1 ? tabs[1].id : tabs[0].id);

/*
 * What a doc is, on its own tab, the first on its page: its fields, by its
 * type, then its body, as written. Every doc can have both, and they're the
 * doc itself, so the tab is always there, and says so when nothing more is
 * written than its name and sentence, unless `children` says more. Its
 * fields are its declaration's; where other projects contribute to it, each
 * contribution's body gets a column beside its declaration's. `children` is
 * anything more about the doc itself, such as the file it's written in or a
 * tradeoff's drawback and benefit, under the rest.
 */
export function About({ kind, doc, children, ...go }: DocGo & { kind: string; doc: Doc; children?: ReactNode }) {
  const fields = facets(kind, declaration(doc), go);
  const written = hasBody(doc);
  return (
    <Box component="section" id="about" sx={{ display: "grid", gap: 2, mb: 4 }}>
      {fields.length ? <Facets items={fields} /> : null}
      {written ? <Bodies {...go} doc={doc} /> : null}
      {!fields.length && !written && !children ? <Empty>Nothing more is written about it than its name and sentence above.</Empty> : null}
      {children}
    </Box>
  );
}
