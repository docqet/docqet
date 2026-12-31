// docqet:implements capability:view-updates
import { useState } from "react";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import LayersOutlinedIcon from "@mui/icons-material/LayersOutlined";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import { KindIcon } from "../indexParts";
import { Listing, type ListFilter } from "../list/Listing";
import { Excerpt } from "../markdown/Markdown";
import { nameOf } from "../peek/PeekBody";
import { releaseHref, updateHref } from "../../routes";
import { projectName, projectsChosen, type DocqetState } from "../../state";
import type { Release, Update } from "../../services/docqet/updates";
import { docAt, useFeedback } from "../feedback/data";
import { When } from "../feedback/parts";
import { reach } from "../feedback/pieces";
import { dateOf, useUpdates } from "./data";
import { Draft, UPDATE_KIND_IDS, UpdateKindIcon, UpdateLines, answeredBy, kindMix, kindName, updatesCount } from "./parts";

const NONE = "none";

/* A row: a release with its updates, or one update in none. */
type Row = { id: string; at: string; release: Release | null; updates: Update[]; draft: boolean };

const docsOf = (updates: Update[]) => [...new Set(updates.flatMap((u) => u.docs))];

/*
 * Updates, newest first. On the list, a release is one row, opening to what's
 * in it. On a doc's page, `about`, each update is a row of its own that says
 * which release it's in, since only some of a release may be about the doc.
 */
export function UpdatesListing({ state, updates, about }: { state: DocqetState; updates: Update[]; about?: string }) {
  const { releases, all } = useUpdates();
  const [expanded, setExpanded] = useState<string[]>([]);
  const whole = !about;
  const showing = projectsChosen(state).map((p) => p.id);

  const rows: Row[] = [
    ...updates.filter((u) => about || !u.release).map((u) => ({ id: u.id, at: dateOf(u), release: null, updates: [u], draft: !u.publishedAt })),
    ...(about ? [] : releases)
      .map((r) => ({ id: r.id, at: dateOf(r), release: r, updates: all.filter((u) => u.release === r.id), draft: !r.publishedAt }))
      /* One with nothing in it yet shows wherever its project does. */
      .filter((r) => r.updates.some((u) => updates.includes(u)) || (!r.updates.length && showing.includes(r.release.project))),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  const nameOfRef = (ref: string) => {
    const at = docAt(state, ref);
    return at ? nameOf(state, at) : ref;
  };
  const projectOf = (r: Row) => r.release?.project ?? r.updates[0].project;
  const filters: ListFilter<Row>[] = [
    {
      id: "state",
      label: "State",
      values: ["published", "draft"],
      name: (v) => (v === "draft" ? "Draft" : "Published"),
      of: (r) => [r.draft ? "draft" : "published"],
    },
    { id: "type", label: "Kind", values: UPDATE_KIND_IDS, name: (v) => kindName(v as Update["kind"]), of: (r) => r.updates.map((u) => u.kind) },
    ...(whole && releases.length
      ? [
          {
            id: "release",
            label: "Release",
            values: [NONE, ...releases.map((r) => r.id)],
            name: (v: string) => releases.find((r) => r.id === v)?.name ?? "In no release",
            of: (r: Row) => [r.release?.id ?? NONE],
          },
        ]
      : []),
    ...(whole
      ? [
          {
            id: "about",
            label: "About",
            values: [NONE, ...docsOf(updates)],
            name: (v: string) => (v === NONE ? "Not about a doc yet" : nameOfRef(v)),
            of: (r: Row) => r.updates.flatMap((u) => (u.docs.length ? u.docs : [NONE])),
          },
        ]
      : []),
    ...(whole && showing.length > 1
      ? [{ id: "from", label: "Project", values: showing, name: (v: string) => projectName(state, v), of: (r: Row) => [projectOf(r)] }]
      : []),
  ];

  return (
    <Listing
      rows={rows}
      rowKey={(r) => r.id}
      href={(r) => (r.release ? releaseHref(r.id) : updateHref(r.id))}
      of={{ one: "update", many: "updates", none: "No updates match." }}
      title={null}
      name={whole ? undefined : "updates"}
      search={(r) => [r.release?.name, r.release?.intro, ...r.updates.flatMap((u) => [u.title, u.body])].join(" ")}
      filters={filters}
      leadWidth={30}
      empty="Nobody has written an update yet."
      item={(r) => {
        const [first] = r.updates;
        const open = expanded.includes(r.id);
        return {
          lead: r.release ? (
            <Tooltip title={open ? "Hide what’s in the release" : "Show what’s in the release"}>
              <Box
                component="button"
                type="button"
                aria-expanded={open}
                aria-label={`What’s in ${r.release.name}`}
                onClick={() => setExpanded(open ? expanded.filter((x) => x !== r.id) : [...expanded, r.id])}
                sx={leadButtonSx}
              >
                <LayersOutlinedIcon sx={{ fontSize: 19 }} />
              </Box>
            </Tooltip>
          ) : (
            <UpdateKindIcon kind={first.kind} size={19} />
          ),
          title: r.release ? r.release.name : first.title,
          tags: r.draft ? <Draft whenLive={!r.release && first.publishWhenLive} /> : null,
          body: <Excerpt text={r.release ? r.release.intro : first.body} lines={1} />,
          meta: <Meta state={state} row={r} about={about} />,
          figure: <When at={r.at} />,
          under:
            r.release && open ? (
              <Box sx={{ mt: 1.25, pt: 1.25, borderTop: 1, borderColor: "divider" }}>
                {r.updates.length ? <UpdateLines updates={r.updates} after={() => null} /> : "Nothing’s in it yet."}
              </Box>
            ) : null,
        };
      }}
    />
  );
}

/* The same quiet line for one update, where it's listed with the rest of its release. */
export const UpdateMeta = ({ state, update: u }: { state: DocqetState; update: Update }) => (
  <Meta state={state} row={{ id: u.id, at: dateOf(u), release: null, updates: [u], draft: !u.publishedAt }} />
);

/* A row's quiet line: what kind it is, or how many of each a release has; then what it's about, whom it answers and what's attached. */
function Meta({ state, row: r, about }: { state: DocqetState; row: Row; about?: string }) {
  const { all: feedback } = useFeedback();
  const { releases } = useUpdates();
  const [first] = r.updates;
  const docs = docsOf(r.updates);
  const users = reach(r.updates.flatMap((u) => answeredBy(u, feedback)));
  const files = r.release ? 0 : first.files.length;
  const within = about && first.release ? releases.find((x) => x.id === first.release) : undefined;
  return (
    <Box component="span" sx={{ display: "inline-flex", flexWrap: "wrap", gap: "2px 16px", maxWidth: "100%", color: "text.secondary" }}>
      {r.release ? (
        <>
          <Box component="strong" sx={{ fontWeight: 600, color: "text.primary" }}>
            {updatesCount(r.updates.length)}
          </Box>
          <span>{kindMix(r.updates)}</span>
        </>
      ) : (
        <span>{kindName(first.kind)}</span>
      )}
      {docs
        .filter((ref) => ref !== about)
        .flatMap((ref) => docAt(state, ref) ?? [])
        .map((at) => (
          <Box component="span" key={`${at.kind}:${at.id}`} sx={partSx}>
            <KindIcon kind={at.kind} size={14} />
            {nameOf(state, at)}
          </Box>
        ))}
      {docs.length || !r.updates.length ? null : <span>Not about a doc yet</span>}
      {users ? (
        <Box component="span" sx={partSx}>
          <ForumOutlinedIcon sx={{ fontSize: 14 }} />
          Answers {users} {users === 1 ? "user" : "users"}
        </Box>
      ) : null}
      {files ? (
        <Box component="span" sx={partSx}>
          <AttachFileRoundedIcon sx={{ fontSize: 14 }} />
          {files} attached
        </Box>
      ) : null}
      {within ? (
        <Box component="span" sx={partSx}>
          <LayersOutlinedIcon sx={{ fontSize: 14 }} />
          {within.name}
        </Box>
      ) : null}
    </Box>
  );
}

const partSx = { display: "inline-flex", alignItems: "center", gap: 0.5, minWidth: 0 } as const;
const leadButtonSx = {
  display: "inline-grid",
  placeItems: "center",
  flex: "none",
  width: 26,
  height: 26,
  p: 0,
  my: "-3px",
  color: "primary.main",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "5px",
  cursor: "pointer",
  "&:hover": { bgcolor: "surface.accentSoft" },
} as const;
