import type { ReactNode } from "react";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowUpwardRoundedIcon from "@mui/icons-material/ArrowUpwardRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import Box from "@mui/material/Box";
import Skeleton from "@mui/material/Skeleton";
import type { SvgIconComponent } from "@mui/icons-material";
import ReactMarkdown from "react-markdown";
import { ellipsisSx } from "../indexParts";
import { ReadError, useDelayed } from "../ReadFallback";
import { updateHref } from "../../routes";
import { objectHref } from "../../services/docqet/objects";
import type { Update, UpdateFile, UpdateKind } from "../../services/docqet/updates";
import type { Feedback } from "../../services/docqet/feedback";
import { useFeedback } from "../feedback/data";
import { When } from "../feedback/parts";
import { dateOf, useUpdates } from "./data";

/* The pieces every view of updates shares: their kinds, whether they're drafts, and what users see. */

export const UPDATE_KIND_IDS: UpdateKind[] = ["new", "improved", "fixed"];
const KINDS: Record<UpdateKind, { name: string; icon: SvgIconComponent }> = {
  new: { name: "New", icon: AddRoundedIcon },
  improved: { name: "Improved", icon: ArrowUpwardRoundedIcon },
  fixed: { name: "Fixed", icon: CheckRoundedIcon },
};
export const kindName = (kind: UpdateKind) => KINDS[kind].name;

/* An update's kind, as an icon. It's decoration: its name is always beside it. */
export function UpdateKindIcon({ kind, size = 18 }: { kind: UpdateKind; size?: number }) {
  const { icon: Icon } = KINDS[kind];
  return <Icon aria-hidden sx={{ fontSize: size, flex: "none", color: "text.secondary" }} />;
}

/* How many of each kind, as in "2 new, 1 fixed". */
export const kindMix = (updates: Update[]) =>
  UPDATE_KIND_IDS.map((k) => ({ k, n: updates.filter((u) => u.kind === k).length }))
    .filter(({ n }) => n)
    .map(({ k, n }) => `${n} ${kindName(k).toLowerCase()}`)
    .join(", ");

export const updatesCount = (n: number) => (n === 1 ? "1 update" : `${n} updates`);

/* That users can't see it yet. Published is the usual, so it isn't said. */
export function Draft({ whenLive = false }: { whenLive?: boolean }) {
  return (
    <Box
      component="span"
      sx={{
        flex: "none",
        px: "7px",
        fontSize: 11,
        fontWeight: 600,
        lineHeight: "18px",
        color: "warning.main",
        border: 1,
        borderColor: "warning.main",
        borderRadius: 999,
      }}
    >
      {whenLive ? "Draft, publishes once it’s live" : "Draft"}
    </Box>
  );
}

/* The feedback an update answers, whether each piece on its own or through its group. */
export const answeredBy = (update: { answers: string[] }, all: Feedback[]) =>
  all.filter((f) => update.answers.includes(f.id) || (f.group && update.answers.includes(f.group.id)));

/* An update's words, with only what an app shows of them: paragraphs, lists, bold and links. */
export function UpdateWords({ children }: { children: string }) {
  return (
    <Box
      sx={{
        overflowWrap: "anywhere",
        "& p + p, & p + ul, & p + ol, & ul + p, & ol + p": { mt: 0.75 },
        "& ul": { pl: 2.25, listStyle: "disc" },
        "& ol": { pl: 2.25, listStyle: "decimal" },
        "& a": { color: "primary.main" },
      }}
    >
      <ReactMarkdown
        allowedElements={["p", "ul", "ol", "li", "strong", "a"]}
        unwrapDisallowed
        components={{
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </Box>
  );
}

/* That users are told people asked for it, as they're told. */
export function AskedFor() {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, fontSize: 13, fontWeight: 550, color: "primary.main" }}>
      <ForumOutlinedIcon sx={{ fontSize: 15 }} />
      You asked for this
    </Box>
  );
}

/* An image or video on an update, or one about to be, from the browser. */
export type Media = { id: string; src: string; description: string; video: boolean };
export const mediaOf = (product: string, files: UpdateFile[]): Media[] =>
  files.map((f) => ({ id: f.objectId, src: objectHref(product, f.objectId), description: f.description, video: f.video }));

export function UpdateMedia({ media, maxHeight = 260 }: { media: Media[]; maxHeight?: number }) {
  const sx = { display: "block", width: "100%", maxHeight, objectFit: "contain", bgcolor: "background.default", borderRadius: "8px" } as const;
  return media.map((m) =>
    m.video ? (
      <Box component="video" key={m.id} controls preload="metadata" aria-label={m.description} src={m.src} sx={sx} />
    ) : (
      <Box component="img" key={m.id} src={m.src} alt={m.description} sx={sx} />
    ),
  );
}

/*
 * An update as its users read it, in this page's colors rather than the
 * app's: the same words, and only what an app shows of them.
 */
export function AsUsersSee({ update: u, media }: { update: Pick<Update, "kind" | "title" | "body" | "askedFor" | "answers">; media: Media[] }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75, minWidth: 0, fontSize: 14, lineHeight: 1.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, fontSize: 12.5, fontWeight: 600, color: "text.secondary" }}>
        <UpdateKindIcon kind={u.kind} size={16} />
        {kindName(u.kind)}
      </Box>
      <Box component="strong" sx={{ fontSize: 15.5, fontWeight: 600, lineHeight: 1.35, overflowWrap: "anywhere" }}>
        {u.title || "Its title"}
      </Box>
      {u.askedFor && u.answers.length ? <AskedFor /> : null}
      {u.body ? (
        <Box sx={{ color: "text.secondary" }}>
          <UpdateWords>{u.body}</UpdateWords>
        </Box>
      ) : null}
      <UpdateMedia media={media} />
    </Box>
  );
}

/* Updates as a line each, for a peek or a card. */
export function UpdateLines({ updates, after }: { updates: Update[]; after?: (u: Update) => ReactNode }) {
  return (
    <Box component="ul" sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
      {updates.map((u) => (
        <Box component="li" key={u.id} sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0, fontSize: 13.5 }}>
          <UpdateKindIcon kind={u.kind} size={16} />
          <Box
            component="a"
            href={updateHref(u.id)}
            sx={[ellipsisSx, { flex: 1, color: "text.primary", textDecoration: "none", "&:hover": { color: "primary.main" } }]}
          >
            {u.title}
          </Box>
          {u.publishedAt ? null : <Draft whenLive={u.publishWhenLive} />}
          {after ? after(u) : <When at={dateOf(u)} />}
        </Box>
      ))}
    </Box>
  );
}

/* The updates that answer some feedback, and the one it was given about, for a page or peek of it. */
export function useUpdatesOf(pieces: Feedback[]) {
  const { all } = useUpdates();
  return {
    answers: all.filter((u) => answeredBy(u, pieces).length),
    about: all.filter((u) => pieces.some((f) => f.update === u.id)),
  };
}

/* What users have said about an update since it came out. */
export const useSaidAbout = (update: string) => useFeedback().all.filter((f) => f.update === update);

/* What stands in for updates until they're read, or says that they couldn't be. */
export function UpdatesPending() {
  const { error, retry } = useUpdates();
  const slow = useDelayed(!error);
  if (error) return <ReadError what="the updates" onRetry={retry} error={error} />;
  return (
    <Box aria-busy="true" sx={{ display: "grid", gap: 1, visibility: slow ? "visible" : "hidden" }}>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} variant="rounded" height={64} />
      ))}
    </Box>
  );
}
