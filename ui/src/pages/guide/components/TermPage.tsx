import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import type { ReactNode } from "react";
import { GuideMarkdown } from "../../../components/guide/GuideMarkdown";
import { termIcon } from "../../../components/term/termIcon";
import { anchorOf } from "../../../guide";
import type { GuideResource, GuideTerm } from "../../../services/docqet/guide";
import { PageHeader, Section, Tabs, type TabDef } from "../../../components/shell/layout";
import { ChoosingTab, RevisitingTab, WritingTab } from "./DocGuide";
import type { LinkTo } from "./Flow";
import { guideCardSx, guideTabs, measureSx, readingSx } from "./guideParts";

/*
 * One of Docqet's words, on its own page in the guide, as `/guide/gap`,
 * laid out as a doc's page is: where it sits as the trail; its mark, name
 * and summary as the heading; then its tabs, and beside them a rail of the
 * words around it. Meaning is what more it means, with an example, its
 * values, each anchored as `#impact-blocking`, and anything the page adds,
 * such as how a figure is worked out (`children`). A doc type, or a group
 * of them, adds a tab each for choosing, writing and revisiting one, so a
 * reader sees one part at a time. The rail holds what it's part of, its
 * parts, the doc types a group includes and the words to read beside it.
 * docqet:implements capability:look-up-a-docqet-word
 */
export function TermPage({
  g,
  term,
  link,
  tab,
  children,
}: {
  g: GuideResource;
  term: GuideTerm;
  link: LinkTo;
  /* The tab the address names, if any. */
  tab: string | null;
  children?: ReactNode;
}) {
  const within = term.within ? g.terms[term.within] : undefined;
  const category = g.categories.find((c) => c.ids.includes(term.id));
  const meaning = !!(term.expanded || term.example || term.values?.length || children);
  const tabs: TabDef[] = [...(meaning || !term.doc ? [{ id: "meaning", label: "Meaning" }] : []), ...(term.doc ? guideTabs(term.doc) : [])];
  const current = tabs.some((t) => t.id === tab) ? tab! : tabs[0].id;
  const rail = <Rail g={g} term={term} link={link} />;
  return (
    <Box
      component="article"
      aria-labelledby={`${term.id}-name`}
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) 260px" },
        columnGap: 4,
        alignItems: "start",
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <PageHeader
          trail={
            <>
              <span>Guide</span>
              {category ? (
                <>
                  <Sep />
                  <span>{category.name}</span>
                </>
              ) : null}
              {within ? (
                <>
                  <Sep />
                  <a href={link(within.id)}>{within.name}</a>
                </>
              ) : null}
            </>
          }
          icon={termIcon(term.id)}
          title={<span id={`${term.id}-name`}>{term.name}</span>}
          lede={<GuideMarkdown text={term.summary} link={link} inline />}
          focal
        />
        {tabs.length > 1 ? <Tabs tabs={tabs} current={current} /> : <Box sx={{ mb: 1 }} />}
        {current === "meaning" ? (
          <Meaning term={term} link={link}>
            {children}
          </Meaning>
        ) : current === "choosing" && term.doc ? (
          <ChoosingTab g={g} term={term} doc={term.doc} link={link} />
        ) : current === "writing" && term.doc ? (
          <WritingTab g={g} doc={term.doc} link={link} />
        ) : current === "revisiting" && term.doc ? (
          <RevisitingTab g={g} doc={term.doc} link={link} />
        ) : null}
      </Box>
      {rail}
    </Box>
  );
}

/* A step in the trail. */
const Sep = () => (
  <Box component="span" aria-hidden sx={{ color: "text.disabled" }}>
    /
  </Box>
);

/* What more the word means, an example of it, its values, and how it's worked out, where it's a figure. */
function Meaning({ term, link, children }: { term: GuideTerm; link: LinkTo; children?: ReactNode }) {
  return (
    <>
      {term.expanded || term.example ? (
        <Box sx={{ mb: 4 }}>
          <GuideMarkdown text={term.expanded} link={link} sx={[readingSx, measureSx]} />
          {term.example ? <Example text={term.example} link={link} /> : null}
        </Box>
      ) : null}
      {term.values?.length ? (
        <Section title="Values" count={term.values.length} note="Each value it takes, and what it means.">
          <Box component="dl" sx={[guideCardSx, { m: 0, p: 0, overflow: "hidden" }]}>
            {term.values.map((v) => {
              const icon = termIcon(`${term.id}/${v.id}`);
              return (
                <Box key={v.id} id={anchorOf(`${term.id}/${v.id}`)} sx={valueSx}>
                  <Box component="dt" sx={{ minWidth: 0 }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, fontSize: 14.5, fontWeight: 650 }}>
                      {icon}
                      {v.name}
                    </Box>
                    <Box component="code" sx={{ display: "block", mt: 0.25, fontFamily: "fontFamilyMono", fontSize: 12, color: "text.disabled" }}>
                      {v.id}
                    </Box>
                  </Box>
                  <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
                    <GuideMarkdown text={v.summary} link={link} inline />
                    <GuideMarkdown text={v.expanded} link={link} sx={{ mt: 0.75, fontSize: 13.5, color: "text.secondary" }} />
                    {v.example ? (
                      <Box sx={{ mt: 0.75, fontSize: 13.5, color: "text.secondary" }}>
                        <Box component="span" sx={{ fontWeight: 600 }}>
                          For example:
                        </Box>{" "}
                        <GuideMarkdown text={v.example} link={link} inline sx={{ color: "text.primary" }} />
                      </Box>
                    ) : null}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Section>
      ) : null}
      {children ? <Section title={<>How it&rsquo;s worked out</>}>{children}</Section> : null}
      {!term.expanded && !term.example && !term.values?.length && !children ? (
        <Box component="p" sx={[readingSx, { color: "text.secondary" }]}>
          Its summary, above, says all the guide does about it.
        </Box>
      ) : null}
    </>
  );
}

/* An example of the word in use, set apart in the accent's soft fill. */
function Example({ text, link }: { text: string; link: LinkTo }) {
  return (
    <Box
      sx={[
        measureSx,
        {
          mt: 2.5,
          px: 2,
          py: 1.5,
          bgcolor: "surface.accentSoft",
          border: 1,
          borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 20%, transparent)`,
          borderRadius: "10px",
        },
      ]}
    >
      <Box sx={{ typography: "overline", color: "primary.main", mb: 0.5 }}>For example</Box>
      <GuideMarkdown text={text} link={link} sx={readingSx} />
    </Box>
  );
}

/*
 * The words around this one: what it's part of, its parts, the doc types a
 * group includes, and the words to read beside it, each a link to its page.
 * Nothing shows when there are none.
 */
function Rail({ g, term, link }: { g: GuideResource; term: GuideTerm; link: LinkTo }) {
  const inOrder = g.categories.flatMap((c) => c.ids);
  const parts = inOrder.filter((id) => g.terms[id]?.within === term.id);
  const groups: { label: string; ids: string[] }[] = [
    { label: "Part of", ids: term.within ? [term.within] : [] },
    { label: "Parts", ids: parts },
    { label: "Includes", ids: term.doc?.includes ?? [] },
    { label: "See also", ids: (term.see ?? []).filter((id) => id !== term.within && !parts.includes(id)) },
  ].filter((gr) => gr.ids.length);
  if (!groups.length) return null;
  return (
    <Box
      component="aside"
      aria-label="Words around it"
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 2,
        mt: { xs: 4, md: 0 },
        position: { md: "sticky" },
        top: { md: 0 },
        px: 2,
        py: 1.75,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: "12px",
      }}
    >
      {groups.map((gr) => (
        <Box component="section" key={gr.label} aria-label={gr.label} sx={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <Box component="h2" sx={{ mb: 0.25, typography: "overline", color: "text.disabled" }}>
            {gr.label}
          </Box>
          {gr.ids.map((id) => (
            <Box component="a" key={id} href={link(id)} sx={railRowSx}>
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none", width: 18 }}>
                {termIcon(id) ?? <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "text.disabled" }} />}
              </Box>
              <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {g.terms[id]?.name ?? id}
              </Box>
            </Box>
          ))}
        </Box>
      ))}
    </Box>
  );
}

/* A value: its name and ID, then what it means, side by side where there's room, ruled off from the next. */
const valueSx: SystemStyleObject<Theme> = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "180px minmax(0, 1fr)" },
  columnGap: 2.5,
  rowGap: 0.75,
  px: 2,
  py: 1.5,
  fontSize: 14.5,
  lineHeight: 1.55,
  scrollMarginTop: 16,
  "& + &": { borderTop: 1, borderColor: "divider" },
  "&:target": { bgcolor: "surface.accentSoft", boxShadow: (t) => `inset 3px 0 0 ${t.vars.palette.primary.main}` },
};

const railRowSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 1,
  py: "5px",
  px: 0.75,
  mx: -0.75,
  fontSize: 13.5,
  color: "inherit",
  textDecoration: "none",
  borderRadius: "6px",
  "&:hover": { color: "primary.main", bgcolor: "surface.accentSoft" },
};
