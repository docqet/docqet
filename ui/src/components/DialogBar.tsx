import type { ReactNode } from "react";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import { barIconSx } from "./shell/barIcon";

/*
 * The bar across the top of a dialog, such as a doc's map: built like the
 * app's top bar, with a mark, the dialog's title, any actions, and Close,
 * its icons muted and lit in the accent as the top bar's are.
 */
export function DialogBar({ icon, title, actions, onClose }: { icon?: ReactNode; title: ReactNode; actions?: ReactNode; onClose: () => void }) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        minHeight: 56,
        pl: 2,
        pr: 1.5,
        bgcolor: "background.paper",
        borderBottom: 1,
        borderColor: "divider",
        "& > svg": { fontSize: 20, color: "primary.main" },
      }}
    >
      {icon}
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          fontSize: 15,
          fontWeight: 650,
          letterSpacing: "-0.01em",
          color: "text.primary",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {title}
      </Box>
      {actions}
      <Tooltip title="Close">
        <IconButton aria-label="Close" onClick={onClose} sx={barIconSx}>
          <CloseRoundedIcon sx={{ fontSize: 20 }} />
        </IconButton>
      </Tooltip>
    </Box>
  );
}
