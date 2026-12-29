import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Portal from "@mui/material/Portal";
import Snackbar from "@mui/material/Snackbar";
import Tooltip from "@mui/material/Tooltip";
import { ellipsisSx } from "../indexParts";

/*
 * Toasts: what happened, which thing it happened to, and one thing to do
 * about it, such as Undo. One is for a change whose result leaves the
 * reader's sight, or that's to several things at once, and for any that
 * wasn't saved. Anything else already shows on the page, so it has none.
 */
export type Toast = { what: string; detail?: string; action?: { label: string; run: () => void } };

type Kind = "done" | "failed";
type Shown = Toast & { key: number };
/* Shows a toast in place of the last of its kind, or with null, takes that one away. */
type ShowToast = (kind: Kind, toast: Toast | null) => void;

const Show = createContext<ShowToast | null>(null);

export function useToast(): ShowToast {
  const show = useContext(Show);
  if (!show) throw new Error("useToast is for what's inside ToastsProvider");
  return show;
}

/* How long one that says something was done stays. It waits while it's pointed at or focused. */
const DONE_MS = 6000;

let lastKey = 0;

/*
 * Shows the toasts at the top right, over everything, clear of a peek that
 * opens under the bar. There are two at most: the last thing done, which goes
 * by itself, and the last that failed, which stays until it's dismissed or
 * something is saved.
 */
export function ToastsProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Record<Kind, Shown | null>>({ done: null, failed: null });
  const show = useCallback<ShowToast>((kind, toast) => {
    const next = toast && { ...toast, key: ++lastKey };
    setShown((now) => (now[kind] === next ? now : { ...now, [kind]: next }));
  }, []);
  return (
    <Show.Provider value={show}>
      {children}
      {shown.failed || shown.done ? (
        <Portal>
          <Box
            sx={{
              position: "fixed",
              top: 6,
              right: 12,
              zIndex: "snackbar",
              display: "flex",
              flexDirection: "column",
              gap: 1,
              width: 420,
              maxWidth: "calc(100vw - 24px)",
            }}
          >
            {(["failed", "done"] as const).map((kind) => {
              const toast = shown[kind];
              return toast ? <OneToast key={toast.key} kind={kind} toast={toast} onClose={() => show(kind, null)} /> : null;
            })}
          </Box>
        </Portal>
      ) : null}
    </Show.Provider>
  );
}

function OneToast({ kind, toast, onClose }: { kind: Kind; toast: Toast; onClose: () => void }) {
  const failed = kind === "failed";
  const { what, detail, action } = toast;
  return (
    <Snackbar
      open
      autoHideDuration={failed ? null : DONE_MS}
      /* Only time closes it here: a click elsewhere isn't about it, and Esc is for the peek in front. */
      onClose={(_e, reason) => reason === "timeout" && onClose()}
      transitionDuration={0}
      /* Placed by the column it's in, rather than on its own. */
      sx={{ position: "static", transform: "none" }}
    >
      <Alert
        role={failed ? "alert" : "status"}
        severity={failed ? "error" : "success"}
        icon={failed ? <ErrorOutlineRoundedIcon /> : <CheckCircleOutlineRoundedIcon />}
        action={
          <>
            {action ? (
              <Button
                size="small"
                onClick={() => {
                  onClose();
                  action.run();
                }}
                sx={{ height: { xs: 44, sm: 34 }, px: 1.25, fontSize: 13.5, whiteSpace: "nowrap", color: "toast.action" }}
              >
                {action.label}
              </Button>
            ) : null}
            <Tooltip title="Dismiss">
              <IconButton
                aria-label="Dismiss"
                onClick={onClose}
                sx={{ width: { xs: 44, sm: 34 }, height: { xs: 44, sm: 34 }, borderRadius: "6px", color: "text.secondary" }}
              >
                <CloseRoundedIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>
          </>
        }
        sx={{
          alignItems: "center",
          boxSizing: "border-box",
          width: "100%",
          minHeight: 60,
          py: 1,
          pl: 1.75,
          pr: 1,
          color: "text.primary",
          bgcolor: failed ? "toast.failed" : "toast.done",
          border: 1,
          borderColor: failed ? "toast.failedBorder" : "toast.doneBorder",
          borderRadius: "10px",
          boxShadow: 8,
          animation: "toast-in 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
          "@keyframes toast-in": { from: { opacity: 0, transform: "translateY(-12px)" } },
          "@media (prefers-reduced-motion: reduce)": { animation: "none" },
          "& .MuiAlert-icon": { mr: 1.5, p: 0, fontSize: 21, color: failed ? "error.main" : "success.main" },
          "& .MuiAlert-message": { flex: 1, minWidth: 0, p: 0 },
          "& .MuiAlert-action": { alignItems: "center", gap: 0.25, m: 0, p: 0, pl: 1 },
        }}
      >
        <Box sx={{ fontSize: 14, fontWeight: 600, lineHeight: "20px" }}>{what}</Box>
        {detail ? (
          <Box sx={[{ fontSize: 13, lineHeight: "18px", color: "text.secondary" }, failed ? { overflowWrap: "anywhere" } : ellipsisSx]}>{detail}</Box>
        ) : null}
      </Alert>
    </Snackbar>
  );
}
