import { useId, useState, type ReactNode } from "react";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import SearchOffRoundedIcon from "@mui/icons-material/SearchOffRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Skeleton from "@mui/material/Skeleton";
import Tooltip from "@mui/material/Tooltip";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { projectOf, useCodeFile } from "../../code";
import { rawURL, viewURL } from "../../services/repository";
import { projectName, type DocqetState, type EvidencePlace } from "../../state";
import { ReadFallback } from "../ReadFallback";
import { Code } from "./Code";

/* How many lines of a block show before the rest is asked for. */
const SHOWN_LINES = 12;

/* Which lines a place is, as 23, or 23–25 for a block. */
const lines = (p: EvidencePlace) => (p.end > p.line ? `${p.line}–${p.end}` : `${p.line}`);

/* Where a place is, as file:line, or file:line–end for a block. */
export const where = (p: EvidencePlace) => `${p.file}:${lines(p)}`;

/* A faint wash of the text color, for the card's header and its code. */
const wash = (percent: number) => (t: Theme) => `color-mix(in srgb, ${t.vars.palette.text.primary} ${percent}%, transparent)`;

/* A full-width bar at the foot of the card, such as for the rest of its lines. */
const footSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 0.5,
  width: "100%",
  py: 0.5,
  font: "inherit",
  fontSize: 12,
  color: "text.secondary",
  bgcolor: "transparent",
  border: 0,
  borderTop: 1,
  borderColor: "divider",
  cursor: "pointer",
  "&:hover": { color: "text.primary", bgcolor: wash(3) },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: -2 },
};

/*
 * A place in the code, as a card: a header with its file, the folder it's
 * in faint and its name bold, its lines, the project when there are several,
 * and a link to it in the repository at the project's commit, when its
 * docqet.yaml says where; then the code itself, highlighted, read from the
 * working tree or the repository and never from what the server holds. The
 * header folds the code away. `open` shows it straight away. Otherwise it's
 * read only once asked for, as in a narrow rail.
 */
export function CodePlace({ state, place, icon, open: openAtFirst = true }: { state: DocqetState; place: EvidencePlace; icon: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(openAtFirst);
  const body = useId();
  const several = state.projects.length > 1;
  return (
    <Box component="li" sx={{ minWidth: 0, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px", overflow: "hidden" }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, pr: 0.75, bgcolor: wash(2.5) }}>
        <Box
          component="button"
          type="button"
          aria-expanded={open}
          aria-controls={body}
          aria-label={`${open ? "Hide" : "Show"} the code at ${where(place)}`}
          onClick={() => setOpen((o) => !o)}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.75,
            flex: 1,
            minWidth: 0,
            minHeight: 36,
            pl: 1,
            pr: 0.5,
            py: 0.75,
            font: "inherit",
            textAlign: "left",
            color: "inherit",
            bgcolor: "transparent",
            border: 0,
            cursor: "pointer",
            "&:hover .place-file": { color: "primary.main" },
            "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: -2, borderRadius: "10px" },
          }}
        >
          <ExpandMoreRoundedIcon
            sx={{ flex: "none", fontSize: 18, color: "text.disabled", transition: "transform 120ms", transform: open ? "none" : "rotate(-90deg)" }}
          />
          <Box component="span" sx={{ display: "inline-flex", flex: "none", color: "text.disabled", "& svg": { fontSize: 15 } }}>
            {icon}
          </Box>
          <PlaceName place={place} />
          {several && place.project ? (
            <Box component="span" sx={{ flex: "none", fontSize: 12, color: "text.disabled" }}>
              {projectName(state, place.project)}
            </Box>
          ) : null}
        </Box>
        <PlaceLink state={state} place={place} />
      </Box>
      {open ? (
        <Box id={body} sx={{ borderTop: 1, borderColor: "divider" }}>
          <PlaceCode state={state} place={place} />
        </Box>
      ) : null}
    </Box>
  );
}

/* A place's file, the folder it's in faint and its name bold, then its lines. */
export function PlaceName({ place }: { place: EvidencePlace }) {
  const slash = place.file.lastIndexOf("/") + 1;
  return (
    <>
      <Box component="span" sx={{ minWidth: 0, fontFamily: "fontFamilyMono", fontSize: 12.5, overflowWrap: "anywhere" }}>
        <Box component="span" sx={{ color: "text.secondary" }}>
          {place.file.slice(0, slash)}
        </Box>
        <Box component="span" className="place-file" sx={{ fontWeight: 600, color: "text.primary" }}>
          {place.file.slice(slash)}
        </Box>
      </Box>
      <Box
        component="span"
        sx={{
          flex: "none",
          px: 0.75,
          borderRadius: "6px",
          fontFamily: "fontFamilyMono",
          fontSize: 11.5,
          lineHeight: "20px",
          color: "text.secondary",
          bgcolor: wash(6),
        }}
      >
        {place.end > place.line ? "Lines" : "Line"} {lines(place)}
      </Box>
    </>
  );
}

/* A link to a place in the repository at the project's commit, when its docqet.yaml says where. */
export function PlaceLink({ state, place }: { state: DocqetState; place: EvidencePlace }) {
  const project = projectOf(state, place);
  const link = project ? viewURL(project.source, project.commit, place.file, place.line, place.end) : null;
  return link ? (
    <Tooltip title={`Open at ${project!.commit.slice(0, 7)} on ${new URL(link).host}`}>
      <IconButton
        component="a"
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        size="small"
        aria-label={`Open ${where(place)} in the repository`}
        sx={{ flex: "none", color: "text.disabled", "&:hover": { color: "text.primary" } }}
      >
        <OpenInNewRoundedIcon sx={{ fontSize: 15 }} />
      </IconButton>
    </Tooltip>
  ) : null;
}

/* Whether there's anywhere to read a place's code from: only where its project's docqet.yaml says. */
export function canRead(state: DocqetState, place: EvidencePlace): boolean {
  const project = projectOf(state, place);
  return Boolean(project && rawURL(project.source, project.commit, place.file));
}

/* A place's code under its row in a list, in a box of its own. */
export function CodeBox({ state, place, id }: { state: DocqetState; place: EvidencePlace; id: string }) {
  return (
    <Box id={id} sx={{ mt: 0.5, border: 1, borderColor: "divider", borderRadius: "8px", overflow: "hidden" }}>
      <PlaceCode state={state} place={place} />
    </Box>
  );
}

/* Why a place's code isn't shown, in faint text, for what isn't a failure, so there's nothing to retry. */
function Note({ children }: { children: ReactNode }) {
  return (
    <Box component="p" sx={{ m: 0, px: 1.5, py: 1, fontSize: 12.5, color: "text.disabled" }}>
      {children}
    </Box>
  );
}

/*
 * A file that isn't there, as the not-found page says it: what wasn't
 * found, why that may be, and, when the repository says where, a link to
 * look for it there, as for a private repository. Nothing to retry.
 */
function NotFound({ title, lede, link }: { title: string; lede: string; link: string | null }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.75, px: 3, py: 3, textAlign: "center" }}>
      <Box
        sx={{
          display: "grid",
          placeItems: "center",
          width: 36,
          height: 36,
          mb: 0.5,
          borderRadius: "50%",
          color: "text.secondary",
          bgcolor: wash(6),
        }}
      >
        <SearchOffRoundedIcon sx={{ fontSize: 20 }} />
      </Box>
      <Box component="h4" sx={{ m: 0, fontSize: 14, fontWeight: 600, color: "text.primary" }}>
        {title}
      </Box>
      <Box component="p" sx={{ m: 0, maxWidth: 440, fontSize: 12.5, color: "text.secondary" }}>
        {lede}
      </Box>
      {link ? (
        <Box component="a" href={link} target="_blank" rel="noopener noreferrer" sx={{ mt: 0.5, fontSize: 12.5, fontWeight: 550, color: "primary.main" }}>
          Look for it on {new URL(link).host}
        </Box>
      ) : null}
    </Box>
  );
}

/* The lines of a place, once its file is read: as many as SHOWN_LINES, and the rest when asked. */
function PlaceCode({ state, place }: { state: DocqetState; place: EvidencePlace }) {
  const read = useCodeFile(state, place, true);
  const [all, setAll] = useState(false);
  const count = Math.max(1, place.end - place.line + 1);
  if (!read.data && !read.loading && !read.error) return null;
  if (!read.data) {
    return (
      <Box sx={{ px: 1.5, py: 1 }}>
        <ReadFallback
          read={read}
          what="the code from the repository"
          skeleton={Array.from({ length: Math.min(count, 4) }, (_, i) => (
            <Skeleton key={i} variant="text" sx={{ fontSize: 12.5, width: `${85 - i * 12}%` }} />
          ))}
        />
      </Box>
    );
  }
  const { file } = read.data;
  if (!file) return <Note>The code isn&rsquo;t shown here: the project&rsquo;s docqet.yaml doesn&rsquo;t say where its files can be read.</Note>;
  if ("missing" in file) {
    const project = projectOf(state, place);
    return (
      <NotFound
        title="Not found in the repository"
        lede={`Nothing is at this path at ${project?.commit.slice(0, 7)}. The commit may not be pushed yet, the repository may be private, or source.raw in docqet.yaml may be wrong.`}
        link={project ? viewURL(project.source, project.commit, place.file, place.line, place.end) : null}
      />
    );
  }
  const text = file.text.split("\n").slice(place.line - 1, place.end);
  const warning =
    text.length < count
      ? "The repository's file has fewer lines than this place. If this is a preview, its changes may not be committed. Otherwise, check that source.raw in docqet.yaml includes the project's folder."
      : null;
  const shown = all ? text : text.slice(0, SHOWN_LINES);
  return (
    <>
      {warning ? (
        <Alert
          severity="warning"
          sx={{
            borderRadius: 0,
            borderBottom: 1,
            borderColor: "divider",
            py: 0,
            px: 1.5,
            fontSize: 12,
            "& .MuiAlert-icon": { py: 0.75, mr: 0.75, fontSize: 16 },
            "& .MuiAlert-message": { py: 0.75 },
          }}
        >
          {warning}
        </Alert>
      ) : null}
      {shown.length ? <Code file={place.file} lines={shown} first={place.line} /> : null}
      {text.length > SHOWN_LINES ? (
        <Box component="button" type="button" aria-expanded={all} onClick={() => setAll((a) => !a)} sx={footSx}>
          <ExpandMoreRoundedIcon sx={{ fontSize: 16, transform: all ? "rotate(180deg)" : "none" }} />
          {all ? "Show fewer lines" : `Show ${text.length - SHOWN_LINES} more lines`}
        </Box>
      ) : null}
    </>
  );
}
