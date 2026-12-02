import { useRef, type ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { Facets, facets } from "../Fields";
import { Contents, WIDE } from "../markdown/Contents";
import { Body, headingCount, type From } from "../markdown/Markdown";
import { ProjectIcon } from "../shell/ProductPicker";
import { projectName, type Contribution, type Doc, type DocqetState } from "../../state";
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

/* Above what a source says, where several define it: the project it's from. */
export function SourceFrom({ state, from }: { state: DocqetState; from: Contribution }) {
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

/* A body with at least this many headings is outlined beside it. */
const OUTLINED = 2;

/*
 * One body, outlined in Contents beside it when it has headings enough to
 * find your way by. Outlined, it's shown whole, since Contents is how a long
 * one is read, and its headings are anchored, so a section has an address.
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
    <Box sx={{ containerType: "inline-size" }}>
      <Box sx={{ display: "grid", gap: 2, [WIDE]: { gridTemplateColumns: "minmax(0, 1fr) 200px", gap: 4 } }}>
        <Box ref={body} sx={sourceSx}>
          <Body from={from} go={go} limit={Infinity} anchors />
        </Box>
        <Contents body={body} />
      </Box>
    </Box>
  );
}

/*
 * A doc's body, as written, or each source's, side by side, where several
 * wrote one. Side by side, they aren't outlined: there's no room for
 * Contents beside each, and their headings could share ids.
 */
export function Bodies({ doc, ...go }: DocGo & { doc: Doc }) {
  const written = doc.from.filter((f) => f.body.trim());
  if (!written.length) return null;
  if (written.length === 1) return <OneBody from={written[0]} go={go} />;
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

/* Whether About would say nothing more than the header: no fields by its type, and no body. */
export const aboutIsEmpty = (kind: string, doc: Doc, go: DocGo) =>
  !hasBody(doc) && !doc.from.some((f) => facets(kind, f, go).length || (doc.from.length > 1 && f.description));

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
 * written than its name and sentence, unless `children` says more. Where
 * several sources define it, each gets a column. `children` is anything
 * more about the doc itself, such as the file it's written in or a
 * tradeoff's drawback and benefit, under the rest.
 */
export function About({ kind, doc, children, ...go }: DocGo & { kind: string; doc: Doc; children?: ReactNode }) {
  const several = doc.from.length > 1;
  const fielded = doc.from.filter((f) => facets(kind, f, go).length || (several && f.description));
  const written = hasBody(doc);
  return (
    <Box component="section" id="about" sx={{ display: "grid", gap: 2, mb: 4 }}>
      {several && fielded.length ? (
        <Box sx={sourcesSx}>
          {fielded.map((f, i) => (
            <Box key={i} sx={sourceSx}>
              <SourceFrom state={go.state} from={f} />
              {f.description ? (
                <Box component="p" sx={{ fontSize: 15, lineHeight: 1.5 }}>
                  {f.description}
                </Box>
              ) : null}
              <Facets items={facets(kind, f, go)} />
            </Box>
          ))}
        </Box>
      ) : fielded.length ? (
        <Facets items={facets(kind, fielded[0], go)} />
      ) : null}
      {written ? <Bodies {...go} doc={doc} /> : null}
      {!fielded.length && !written && !children ? <Empty>Nothing more is written about it than its name and sentence above.</Empty> : null}
      {children}
    </Box>
  );
}
