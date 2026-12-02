import { useState, type MouseEvent, type ReactNode } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import FitScreenRoundedIcon from "@mui/icons-material/FitScreenRounded";
import OpenInFullRoundedIcon from "@mui/icons-material/OpenInFullRounded";
import ZoomInRoundedIcon from "@mui/icons-material/ZoomInRounded";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import type { Theme } from "@mui/material/styles";

/*
 * Something in a doc's Markdown that's worth seeing large, such as an image,
 * a diagram, a code block or a table: shown in place, fitting the column,
 * with a button to open it in an overlay, nearly the whole window (all of it
 * on a phone). The button shows on hover or focus where there's a pointer,
 * and always where there's only touch.
 *
 * A picture (`picture`: an image or a diagram) also opens when it's clicked,
 * and in the overlay it fits the window, or, clicked again, shows at its own
 * size, scrolling. Code and tables open only from the button, so clicking
 * them still selects their text.
 */

/* In the overlay, a picture fit to it or at its own size. */
const pictureSx = {
  "&.fit": {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "zoom-in",
    "& svg": { width: "100%", height: "100%", maxWidth: "none" },
    "& img": { maxWidth: "100%", maxHeight: "100%", objectFit: "contain" },
  },
  "&.actual": { m: "auto", cursor: "zoom-out", "& svg": { maxWidth: "none", height: "auto" }, "& img": { maxWidth: "none" } },
} as const;

export function Enlarge({
  label,
  large,
  picture = false,
  hug = false,
  children,
}: {
  /* What it is, such as "Diagram" or "Code: go", naming the overlay. */
  label: string;
  /* What the overlay shows. */
  large: ReactNode;
  picture?: boolean;
  /* As wide as what's in it, such as a narrow image, so the button is on it rather than at the column's edge. */
  hug?: boolean;
  /* What shows in place. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [actual, setActual] = useState(false);
  const phone = useMediaQuery((t: Theme) => t.breakpoints.down("sm"));
  const show = () => {
    setActual(false);
    setOpen(true);
  };
  /* A picture inside a link follows the link instead. */
  const onPicture = (e: MouseEvent) => {
    if (!(e.target as Element).closest("a")) show();
  };
  return (
    <Box
      component="span"
      sx={{
        position: "relative",
        display: "block",
        width: hug ? "fit-content" : undefined,
        maxWidth: "100%",
        "@media (hover: hover)": { "& > .enlarge": { opacity: 0 }, "&:hover > .enlarge, &:focus-within > .enlarge": { opacity: 1 } },
      }}
    >
      <Box component="span" onClick={picture ? onPicture : undefined} sx={{ display: "block", cursor: picture ? "zoom-in" : undefined }}>
        {children}
      </Box>
      <Tooltip title="Open large">
        <IconButton
          className="enlarge"
          size="small"
          aria-label={`Open large: ${label}`}
          onClick={show}
          sx={{
            position: "absolute",
            top: 6,
            right: 6,
            color: "text.secondary",
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
            transition: "opacity 120ms ease",
            "&:hover": { bgcolor: "background.paper", color: "text.primary" },
          }}
        >
          <OpenInFullRoundedIcon sx={{ fontSize: 15 }} />
        </IconButton>
      </Tooltip>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullScreen={phone}
        fullWidth
        maxWidth={false}
        aria-label={label}
        slotProps={{ paper: { sx: { height: phone ? "100%" : "calc(100% - 64px)", display: "flex", flexDirection: "column" } } }}
      >
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, pl: 2.5, pr: 1, py: 1, borderBottom: 1, borderColor: "divider" }}>
          <Box sx={{ flex: 1, minWidth: 0, fontSize: 13, fontWeight: 600, color: "text.secondary", overflowWrap: "anywhere" }}>{label}</Box>
          {picture ? (
            <Tooltip title={actual ? "Fit to window" : "Actual size"}>
              <IconButton aria-label={actual ? "Fit to window" : "Actual size"} onClick={() => setActual(!actual)}>
                {actual ? <FitScreenRoundedIcon /> : <ZoomInRoundedIcon />}
              </IconButton>
            </Tooltip>
          ) : null}
          <Tooltip title="Close">
            <IconButton aria-label="Close" onClick={() => setOpen(false)}>
              <CloseRoundedIcon />
            </IconButton>
          </Tooltip>
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, overflow: "auto", display: "flex", p: { xs: 2, sm: 3 } }}>
          {picture ? (
            <Box className={actual ? "actual" : "fit"} onClick={() => setActual(!actual)} sx={pictureSx}>
              {large}
            </Box>
          ) : (
            <Box sx={{ m: "auto", width: "100%", minWidth: 0 }}>{large}</Box>
          )}
        </Box>
      </Dialog>
    </Box>
  );
}
