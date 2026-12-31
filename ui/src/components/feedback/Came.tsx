// docqet:implements capability:view-feedback
import { useEffect, useState, type ReactNode } from "react";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import MailOutlineRoundedIcon from "@mui/icons-material/MailOutlineRounded";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import type { FeedbackError } from "../../services/docqet/feedback";
import { useToast } from "../toasts/Toasts";
import { errorName, errorText } from "./pieces";
import { Tag } from "./parts";

/*
 * What can come with feedback besides its metadata: the details of an error,
 * and the user's email. An app sent them, so they're only ever shown as text.
 */

/* What broke, the browser, where in the code, and the app's last messages. Long code is cut to `lines` until it's asked for. */
export function ErrorDetails({ error, lines = 6 }: { error: FeedbackError; lines?: number }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.75, minWidth: 0 }}>
      {error.message ? (
        <Box
          component="p"
          sx={{ fontFamily: "fontFamilyMono", fontSize: 13.5, lineHeight: 1.5, color: "error.main", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
        >
          {error.message}
        </Box>
      ) : null}
      {error.browser ? (
        <Box component="dl" sx={{ display: "flex", m: 0 }}>
          <Tag name="Browser" value={error.browser} />
        </Box>
      ) : null}
      {error.stack ? <Lines title="Where it broke" all={error.stack.split("\n")} max={lines} /> : null}
      {error.messages?.length ? <Lines title="The app’s last messages" all={error.messages.map((m) => `${m.level}  ${m.text}`)} max={lines} last /> : null}
    </Box>
  );
}

/* Lines of code or messages, the first of them or, with `last`, the last, and a way to the rest. */
function Lines({ title, all, max, last = false }: { title: string; all: string[]; max: number; last?: boolean }) {
  const [whole, setWhole] = useState(false);
  const shown = whole ? all : last ? all.slice(-max) : all.slice(0, max);
  return (
    <Box sx={{ minWidth: 0 }}>
      <Box component="h3" sx={{ m: 0, mb: 0.75, fontSize: 13, fontWeight: 600, color: "text.secondary" }}>
        {title}
      </Box>
      <Box
        component="pre"
        tabIndex={0}
        aria-label={title}
        sx={{
          maxHeight: 360,
          m: 0,
          px: 1.5,
          py: 1.25,
          overflow: "auto",
          fontFamily: "fontFamilyMono",
          fontSize: 12.5,
          lineHeight: 1.6,
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          bgcolor: "background.default",
          border: 1,
          borderColor: "divider",
          borderRadius: "8px",
        }}
      >
        {shown.join("\n")}
      </Box>
      {all.length > max ? (
        <Button size="small" aria-expanded={whole} onClick={() => setWhole(!whole)} sx={{ mt: 0.5, px: 0.5 }}>
          {whole ? "Show less" : `Show all ${all.length} ${last ? "messages" : "lines"}`}
        </Button>
      ) : null}
    </Box>
  );
}

/* Copies an error's details whole, to work from. */
export function CopyError({ error }: { error: FeedbackError }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(errorText(error));
      setCopied(true);
    } catch {
      toast("failed", { what: "That wasn’t copied", detail: "The browser didn’t allow it. Select the text to copy it." });
    }
  };
  return (
    <Button size="small" variant="outlined" startIcon={copied ? <CheckRoundedIcon /> : <ContentCopyRoundedIcon />} onClick={() => void copy()}>
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </Button>
  );
}

/* The error's part of a piece's page. */
export function ErrorSection({ error }: { error: FeedbackError }) {
  return (
    <Box
      component="section"
      aria-label={errorName(error)}
      sx={{ mt: 3.5, p: 2.25, bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px" }}
    >
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.25, mb: 1.5 }}>
        <Box component="h2" sx={{ m: 0, fontSize: 16, fontWeight: 650 }}>
          {errorName(error)}
        </Box>
        <CopyError error={error} />
      </Box>
      <ErrorDetails error={error} />
    </Box>
  );
}

/* Opens the reader's mail to an address, which is encoded so nothing in it can add to the message. */
const mailTo = (email: string) => `mailto:${encodeURIComponent(email).replaceAll("%40", "@")}`;

/* The user's address, and whether they agreed to be written to, which one the app always sends doesn't mean. */
export function EmailCard({ email, agreed }: { email: string; agreed: boolean }) {
  return (
    <>
      <Box sx={{ fontSize: 14, overflowWrap: "anywhere" }}>{email}</Box>
      <Box sx={{ fontSize: 13, color: "text.secondary" }}>
        {agreed ? "They said you can email them." : "The app sent it. They weren’t asked if you can email them."}
      </Box>
      <Button variant="outlined" startIcon={<MailOutlineRoundedIcon />} href={mailTo(email)}>
        Write to them
      </Button>
    </>
  );
}

/* The same in a peek, on one row. */
export function EmailRow({ email, agreed }: { email: string; agreed: boolean }) {
  return (
    <Box
      component="a"
      href={mailTo(email)}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        px: 1.25,
        py: 1,
        color: "text.primary",
        textDecoration: "none",
        border: 1,
        borderColor: "surface.borderStrong",
        borderRadius: "8px",
        "&:hover": { bgcolor: "surface.accentSoft" },
      }}
    >
      <MailOutlineRoundedIcon sx={{ fontSize: 18, color: "primary.main" }} />
      <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
        <Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>
          {agreed ? "Can be emailed" : "Sent by the app, not asked if you can email them"}
        </Box>
        <Box component="span" sx={{ display: "block", fontSize: 13.5, fontWeight: 600, overflowWrap: "anywhere" }}>
          {email}
        </Box>
      </Box>
    </Box>
  );
}

/* A mark in a row's quiet line for something that came with it. */
export function CameWith({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <Box component="span" sx={{ display: "inline-flex", flex: "none", alignItems: "center", gap: 0.5, "& svg": { fontSize: 14 } }}>
      {icon}
      {children}
    </Box>
  );
}
