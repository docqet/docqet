import { useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import CodeRoundedIcon from "@mui/icons-material/CodeRounded";
import { InlineMarkdown } from "../markdown/Markdown";
import { InitiativeTags, initiativesOf } from "../Initiatives";
import { SubjectLink } from "../SubjectLink";
import { EvidenceList } from "../doc/EvidenceList";
import { STABILITY } from "../stability/stability";
import { sectionHref } from "../../routes";
import type { Capability, DocqetState, EvidencePlace, ExpectedOutcome, RubricQuality } from "../../state";

/*
 * What the pages of a gap, an open decision and a tradeoff share, so the
 * three read alike: a header saying what it is and what it's on, its name
 * as the heading and what it says in full under it; then its links, a label
 * column and what each is.
 */

/*
 * The header: its kind, as its label, then what it's on, with the
 * initiatives of the capabilities it covers; its name, as the heading; and
 * what it says in full, cut to three lines when it's long.
 */
export function LeftHeader({
  state,
  label,
  subject,
  capabilities,
  title,
  text,
  aside,
}: {
  state: DocqetState;
  label: ReactNode;
  subject: { type: string; id: string };
  capabilities: Capability[];
  title: ReactNode;
  text?: string | null;
  aside?: ReactNode;
}) {
  return (
    <Box component="header" sx={{ display: "flex", flexDirection: "column", gap: 1.5, maxWidth: 820, mb: 3.5 }}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 8px", fontSize: 13 }}>
        {label}
        <Box component="span" sx={{ color: "text.disabled" }}>
          on
        </Box>
        <SubjectLink state={state} type={subject.type} id={subject.id} withLevel />
        <InitiativeTags state={state} ids={initiativesOf(state, capabilities)} />
        {aside}
      </Box>
      <Box component="h1" sx={{ fontSize: 26, lineHeight: 1.25, letterSpacing: "-0.02em" }}>
        {title}
      </Box>
      {text ? <Clamped text={text} /> : null}
    </Box>
  );
}

/* How long a description can be before it's cut to three lines, with a way to read all of it. */
const CLAMP_FROM = 280;

/* What it says in full, at reading size: cut to three lines when it's long, with "Read all" to open the rest. */
function Clamped({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > CLAMP_FROM;
  return (
    <Box sx={{ fontSize: 16, lineHeight: 1.55, color: "text.secondary" }}>
      <Box
        component="p"
        sx={[{ maxWidth: 780 }, long && !open && { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 3, overflow: "hidden" }]}
      >
        <InlineMarkdown text={text} />
      </Box>
      {long ? (
        <Box
          component="button"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          sx={{ mt: 0.5, p: 0, font: "inherit", fontSize: 13, fontWeight: 600, color: "primary.main", bgcolor: "transparent", border: 0, cursor: "pointer" }}
        >
          {open ? "Show less" : "Read all"}
        </Box>
      ) : null}
    </Box>
  );
}

/* The links it has, a label column and what each is, ruled off above. */
export function LeftLinks({ children }: { children: ReactNode }) {
  return (
    <Box
      component="dl"
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "130px minmax(0, 1fr)" },
        gap: { xs: 0.5, sm: "16px 20px" },
        maxWidth: 820,
        m: 0,
        pt: 2.5,
        borderTop: 1,
        borderColor: "divider",
        "& > dt": { fontSize: 12.5, fontWeight: 600, color: "text.secondary" },
      }}
    >
      {children}
    </Box>
  );
}

/* What each link is, beside its label. */
const ddSx: SystemStyleObject<Theme> = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 10px", m: 0, mb: { xs: 1.5, sm: 0 }, minWidth: 0 };

/* One whose links read as names, lit in the accent under the pointer. */
const linksSx: SystemStyleObject<Theme> = {
  ...ddSx,
  "& a": { color: "text.primary", fontWeight: 600, textDecoration: "none", "&:hover": { color: "primary.main" } },
};

/* One link: its label, then what it is, its links as names. */
export function LeftLink({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <Box component="dd" sx={linksSx}>
        {children}
      </Box>
    </>
  );
}

/* The rubric reference's place for an outcome's quality, on the glossary. */
const qualityHref = (quality: string) => `${sectionHref("glossary", { tab: "rubric" })}#${quality}`;

/* An expected outcome, under its label: what it says, then its quality and level, linked to the rubric. */
export function OutcomeLink({ label, outcome, quality }: { label: ReactNode; outcome: ExpectedOutcome; quality: RubricQuality }) {
  return (
    <>
      <dt>{label}</dt>
      <Box component="dd" sx={{ ...ddSx, flexDirection: "column", alignItems: "flex-start", gap: 0.5 }}>
        <span>&ldquo;{outcome.text}&rdquo;</span>
        <Box
          component="a"
          href={qualityHref(quality.id)}
          sx={{ fontSize: 12.5, fontWeight: 500, color: "text.secondary", textDecoration: "none", "&:hover": { color: "primary.main" } }}
        >
          {quality.name} &middot; {STABILITY[outcome.level].name}
        </Box>
      </Box>
    </>
  );
}

/* Where the code marks it, or that nothing does yet. */
export function InTheCode({ state, places }: { state: DocqetState; places: EvidencePlace[] }) {
  return (
    <LeftLink label="In the code">
      {places.length ? (
        <EvidenceList state={state} places={places} icon={<CodeRoundedIcon sx={{ fontSize: 15 }} />} />
      ) : (
        <Box component="span" sx={{ color: "text.disabled" }}>
          Not marked yet
        </Box>
      )}
    </LeftLink>
  );
}

/* What it says, short enough for the tab's title. */
export const plainTitle = (summary: string) => (summary.length > 60 ? `${summary.slice(0, 60).trimEnd()}…` : summary);
