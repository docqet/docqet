import { useState, type ReactNode } from "react";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Skeleton from "@mui/material/Skeleton";
import Tooltip from "@mui/material/Tooltip";
import { projectOf, useCodeFile } from "../../code";
import { viewURL } from "../../services/repository";
import { projectName, type DocqetState, type EvidencePlace } from "../../state";
import { linkButtonSx } from "../markdown/Markdown";
import { ReadFallback } from "../ReadFallback";
import { Code } from "./Code";

/* How many lines of a block show before the rest is asked for. */
const SHOWN_LINES = 12;

/* Where a place is, as file:line, or file:line–end for a block. */
const where = (p: EvidencePlace) => (p.end > p.line ? `${p.file}:${p.line}–${p.end}` : `${p.file}:${p.line}`);

/*
 * A place in the code: its file and lines, a link to them in the
 * repository at the project's commit, when its docqet.yaml says where, and
 * the code itself, highlighted, read from the working tree or the
 * repository and never from what the server holds. `open` shows the code
 * straight away. Otherwise it's read only once asked for, as in a narrow
 * rail.
 */
export function CodePlace({ state, place, icon, open: openAtFirst = true }: { state: DocqetState; place: EvidencePlace; icon: ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(openAtFirst);
  const project = projectOf(state, place);
  const link = project ? viewURL(project.source, project.commit, place.file, place.line, place.end) : null;
  const several = state.projects.length > 1;
  return (
    <Box component="li" sx={{ display: "flex", alignItems: "flex-start", gap: 1, minWidth: 0 }}>
      <Box component="span" sx={{ display: "inline-flex", flex: "none", mt: "3px", color: "text.disabled" }}>
        {icon}
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75, flex: 1, minWidth: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 1, minHeight: 22 }}>
          <Box component="span" sx={{ fontFamily: "fontFamilyMono", fontSize: 12, color: "text.secondary", overflowWrap: "anywhere" }}>
            {where(place)}
            {several && place.project ? ` · ${projectName(state, place.project)}` : ""}
          </Box>
          {link ? (
            <Tooltip title={`Open at ${project!.commit.slice(0, 7)} on ${new URL(link).host}`}>
              <IconButton
                component="a"
                href={link}
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                aria-label={`Open ${where(place)} in the repository`}
                sx={{ p: "2px", color: "text.disabled", "&:hover": { color: "text.primary" } }}
              >
                <OpenInNewRoundedIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          ) : null}
          {openAtFirst ? null : (
            <Box component="button" type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} sx={{ ...linkButtonSx, fontSize: 12 }}>
              {open ? "Hide code" : "Show code"}
            </Box>
          )}
        </Box>
        {open ? <PlaceCode state={state} place={place} /> : null}
      </Box>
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
      <ReadFallback
        read={read}
        what="the code from the repository"
        inline
        skeleton={
          <Box sx={{ width: "100%" }}>
            {Array.from({ length: Math.min(count, 4) }, (_, i) => (
              <Skeleton key={i} variant="text" sx={{ fontSize: 12.5, width: `${85 - i * 12}%` }} />
            ))}
          </Box>
        }
      />
    );
  }
  const { file } = read.data;
  if (!file) {
    return (
      <Box component="span" sx={{ fontSize: 12, color: "text.disabled" }}>
        The code isn&rsquo;t shown here: the project&rsquo;s docqet.yaml doesn&rsquo;t say where its files can be read.
      </Box>
    );
  }
  const lines = file.text.split("\n").slice(place.line - 1, place.end);
  const short = lines.length < count;
  const warning =
    file.from === "working-tree"
      ? file.changed || short
        ? "This file changed after it was indexed, so these lines may have moved. Run docqet index to catch up."
        : null
      : short
        ? "The repository's file has fewer lines than this place. Check that source.raw in docqet.yaml includes the project's folder."
        : null;
  const shown = all ? lines : lines.slice(0, SHOWN_LINES);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 0.75, minWidth: 0, width: "100%" }}>
      {warning ? (
        <Alert
          severity="warning"
          variant="outlined"
          sx={{ py: 0, px: 1, fontSize: 12, "& .MuiAlert-icon": { py: 0.5, mr: 0.75, fontSize: 16 }, "& .MuiAlert-message": { py: 0.5 } }}
        >
          {warning}
        </Alert>
      ) : null}
      {shown.length ? (
        <Box sx={{ width: "100%" }}>
          <Code file={place.file} lines={shown} first={place.line} />
        </Box>
      ) : null}
      {lines.length > SHOWN_LINES ? (
        <Box component="button" type="button" aria-expanded={all} onClick={() => setAll((a) => !a)} sx={{ ...linkButtonSx, fontSize: 12 }}>
          {all ? "Show fewer lines" : `Show ${lines.length - SHOWN_LINES} more lines`}
        </Box>
      ) : null}
    </Box>
  );
}
