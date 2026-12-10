import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import type { ReactNode } from "react";
import { GuideMarkdown } from "../../../components/guide/GuideMarkdown";
import { termIcon } from "../../../components/term/termIcon";
import { anchorOf } from "../../../guide";
import type { GuideResource, GuideTerm } from "../../../services/docqet/guide";
import { PageHeader } from "../../../components/shell/layout";
import { DocGuide } from "./DocGuide";
import type { LinkTo } from "./Flow";

/*
 * One of Docqet's words, on its own page in the guide, as `/guide/gap`:
 * what it's part of, its mark and name, and its summary, as the page's
 * heading; then its Term, what more it means, with an example, the words to
 * read beside it and its values, each anchored as `#impact-blocking`; then
 * anything the page adds, such as how a figure is worked out; then, for a
 * doc type or a group of them, its Guide: choosing, writing and revisiting
 * one.
 * docqet:implements capability:look-up-a-docqet-word
 */
export function TermPage({ g, term, link, children }: { g: GuideResource; term: GuideTerm; link: LinkTo; children?: ReactNode }) {
  const within = term.within ? g.terms[term.within] : undefined;
  const category = g.categories.find((c) => c.ids.includes(term.id));
  const icon = termIcon(term.id);
  return (
    <Box component="article" aria-labelledby={`${term.id}-name`} sx={{ maxWidth: 860, fontSize: 13.5, lineHeight: 1.55 }}>
      <PageHeader
        kind={
          <>
            {category?.name}
            {within ? (
              <>
                {" › "}
                <Box component="a" href={link(within.id)} sx={{ color: "inherit" }}>
                  {within.name}
                </Box>
              </>
            ) : null}
          </>
        }
        icon={icon}
        title={<span id={`${term.id}-name`}>{term.name}</span>}
        lede={<GuideMarkdown text={term.summary} link={link} inline />}
        focal
      />

      {term.expanded || term.example || term.values?.length || term.see?.length ? (
        <Part label="Term">
          <GuideMarkdown text={term.expanded} link={link} sx={{ color: "text.secondary" }} />
          {term.example ? <Example text={term.example} link={link} /> : null}
          {term.values?.length ? (
            <Box component="dl" sx={{ m: 0, mt: 1.75, display: "flex", flexDirection: "column", gap: 0.5 }}>
              {term.values.map((v) => (
                <Box key={v.id} id={anchorOf(`${term.id}/${v.id}`)} sx={valueSx}>
                  <Box component="dt" sx={{ fontWeight: 650 }}>
                    {v.name}
                    <Box component="code" sx={{ ml: 1, fontFamily: "monospace", fontSize: 11.5, fontWeight: 400, color: "text.disabled" }}>
                      {v.id}
                    </Box>
                  </Box>
                  <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
                    <GuideMarkdown text={v.summary} link={link} inline />
                    <GuideMarkdown text={v.expanded} link={link} sx={{ mt: 0.75, color: "text.secondary" }} />
                    {v.example ? <Example text={v.example} link={link} /> : null}
                  </Box>
                </Box>
              ))}
            </Box>
          ) : null}
          {term.see?.length ? (
            <Box sx={{ mt: 1.5, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75, fontSize: 13 }}>
              <Box component="span" sx={{ color: "text.secondary" }}>
                See
              </Box>
              {term.see.map((id) => (
                <Box component="a" key={id} href={link(id)} sx={chipSx}>
                  {g.terms[id]?.name ?? id}
                </Box>
              ))}
            </Box>
          ) : null}
        </Part>
      ) : null}

      {children}

      {term.doc ? (
        <Part label="Guide">
          <DocGuide g={g} term={term} doc={term.doc} link={link} />
        </Part>
      ) : null}
    </Box>
  );
}

/* A part of a word's page, under a small label: Term, or Guide. */
function Part({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box component="section" aria-label={label} sx={{ mt: 3.5 }}>
      <Box component="h2" sx={{ mb: 1, typography: "overline", fontSize: 12, lineHeight: 1.6, color: "text.disabled" }}>
        {label}
      </Box>
      {children}
    </Box>
  );
}

/* An example of the word in use, set apart. */
function Example({ text, link }: { text: string; link: LinkTo }) {
  return (
    <Box sx={{ mt: 1.25, pl: 1.5, borderLeft: 3, borderColor: "divider", color: "text.secondary" }}>
      <Box component="span" sx={{ fontWeight: 600 }}>
        For example:
      </Box>{" "}
      <Box component="span" sx={{ color: "text.primary" }}>
        <GuideMarkdown text={text} link={link} inline />
      </Box>
    </Box>
  );
}

/* A value: its name, then what it means, side by side where there's room. */
const valueSx: SystemStyleObject<Theme> = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "180px minmax(0, 1fr)" },
  columnGap: 2,
  rowGap: 0.25,
  px: 1.25,
  py: 1,
  borderRadius: "6px",
  scrollMarginTop: 16,
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 3%, transparent)`,
  "&:target": { outline: 2, outlineColor: "primary.main" },
};

const chipSx: SystemStyleObject<Theme> = {
  px: 1,
  py: "1px",
  color: "primary.main",
  textDecoration: "none",
  border: 1,
  borderColor: "divider",
  borderRadius: "999px",
  "&:hover": { borderColor: "primary.main" },
};
