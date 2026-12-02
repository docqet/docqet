import { Fragment } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import { journey } from "../../routes";

/* How many of the last pages on the way here show. */
const SHOWN = 3;

/*
 * How the reader got here: the last pages they came through, oldest first,
 * each a link back to it as they left it. Where the page sits is the
 * trail's; this is the reader's own way here, so it's apart from it, at the
 * far end of the same line. Going back to one cuts the journey there, so it
 * never comes round again. Nothing shows on a page opened afresh.
 */
export function Journey() {
  const visits = journey();
  if (!visits.length) return null;
  const shown = visits.slice(-SHOWN);
  return (
    <Box
      component="nav"
      aria-label="How you got here"
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "4px 6px",
        ml: "auto",
        minWidth: 0,
        fontSize: 12.5,
        color: "text.secondary",
        "& a": { maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
      }}
    >
      <Tooltip title="How you got here: the pages you came through, the last one nearest. Each goes back to it.">
        <HistoryRoundedIcon tabIndex={0} aria-label="How you got here" sx={{ fontSize: 16, color: "text.disabled" }} />
      </Tooltip>
      {visits.length > SHOWN ? (
        <Box component="span" sx={{ color: "text.disabled" }}>
          …
        </Box>
      ) : null}
      {shown.map((v, i) => (
        <Fragment key={`${i}:${v.href}`}>
          {i > 0 || visits.length > SHOWN ? (
            <Box component="span" aria-hidden sx={{ color: "text.disabled" }}>
              →
            </Box>
          ) : null}
          <a href={v.href}>{v.title}</a>
        </Fragment>
      ))}
    </Box>
  );
}
