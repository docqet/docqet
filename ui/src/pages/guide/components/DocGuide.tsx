import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { GuideMarkdown } from "../../../components/guide/GuideMarkdown";
import { Section } from "../../../components/shell/layout";
import { plainName } from "../../../guide";
import type { GuideDoc, GuideField, GuideResource, GuideTerm } from "../../../services/docqet/guide";
import { Examples, Flow, type LinkTo } from "./Flow";
import { fieldsRevisited, guideCardSx, isGroup, measureSx, readingSx } from "./guideParts";

/*
 * A doc type's or a group's guidance on its word's page, a tab each:
 * Choosing whether to write one, Writing it, field by field, and
 * Revisiting it. A group has only Choosing which it is. Each tab is in
 * sections, and each field, flowchart and set of examples is on a card of
 * its own, so a reader can see where one thing ends and the next begins.
 * docqet:implements capability:decide-what-to-write
 */

/* Whether to write one, or for a group, which it is: questions in order, the first yes deciding. */
export function ChoosingTab({ g, term, doc, link }: { g: GuideResource; term: GuideTerm; doc: GuideDoc; link: LinkTo }) {
  const name = plainName(term.name);
  const article = /^[aeiou]/i.test(name) ? "an" : "a";
  const choosing = doc.choosing ?? [];
  const ends = choosing.length > 0 && !choosing[choosing.length - 1].otherwise;
  return (
    <Section
      title={isGroup(doc) ? "Which is it?" : `Is it ${article} ${name}?`}
      note="Ask each question in order. The first yes decides, and every no goes on to the next."
    >
      <Flow
        g={g}
        steps={choosing}
        link={link}
        end={
          ends ? (
            <>
              it&rsquo;s {article} {name}. Write it, choosing its fields as Writing says.
            </>
          ) : undefined
        }
      />
    </Section>
  );
}

/* Whose words to use, from every doc's down to its own; each field, in the order they're written; then the body, and which docs name it. */
export function WritingTab({ g, doc, link }: { g: GuideResource; doc: GuideDoc; link: LinkTo }) {
  const wording = [
    ...(doc.prose ?? []).map((p) => ({
      key: `${p.from}-${p.kind ?? ""}`,
      label: (p.from === "every doc" ? "Every doc" : (g.terms[p.from]?.name.split(" · ")[0] ?? p.from)) + (p.kind ? `, for ${p.kind} ones` : ""),
      text: p.text,
      examples: p.examples,
    })),
    ...(doc.links ? [{ key: "links", label: "Links", text: doc.links, examples: undefined }] : []),
  ];
  return (
    <>
      {wording.length ? (
        <Section title="How to word it" note="What holds for every doc of its kind, from the most general down.">
          <Box component="dl" sx={[guideCardSx, readingSx, { m: 0, p: 0, overflow: "hidden" }]}>
            {wording.map((w) => (
              <Box key={w.key} sx={ruledRowSx}>
                <Box component="dt" sx={rowLabelSx}>
                  {w.label}
                </Box>
                <Box component="dd" sx={{ m: 0, minWidth: 0 }}>
                  <GuideMarkdown text={w.text} link={link} />
                  <Examples examples={w.examples} link={link} />
                </Box>
              </Box>
            ))}
          </Box>
        </Section>
      ) : null}
      {doc.fields?.length ? (
        <Section title="Fields" count={doc.fields.length} note="In the order they're written in its frontmatter.">
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {doc.fields.map((f) => (
              <Box component="article" key={f.name} aria-label={f.name} sx={[guideCardSx, readingSx]}>
                <FieldName g={g} field={f} link={link} />
                {f.writing ? <GuideMarkdown text={f.writing} link={link} sx={[measureSx, { mt: 1 }]} /> : null}
                <Examples examples={f.examples} link={link} />
                {f.choosing?.length ? (
                  <Box sx={{ mt: 2 }}>
                    <Box sx={innerHeadSx}>{f.values?.length ? "Choosing its value" : "Filling it in"}</Box>
                    <Box sx={innerNoteSx}>
                      {f.values?.length ? "A yes is its value, and a no goes on to the next." : "A yes adds what it says, and a no goes on to the next."}
                    </Box>
                    <Flow g={g} steps={f.choosing} field={termOf(g, f)} link={link} doc={false} inset />
                  </Box>
                ) : null}
              </Box>
            ))}
          </Box>
        </Section>
      ) : null}
      {doc.body?.writing || doc.body?.examples?.length ? (
        <Section title="Body" note="The Markdown under the frontmatter, which nothing reads.">
          <Box sx={[guideCardSx, readingSx]}>
            <GuideMarkdown text={doc.body.writing} link={link} sx={measureSx} />
            <Examples examples={doc.body.examples} link={link} />
          </Box>
        </Section>
      ) : null}
      {doc.namedBy?.length ? (
        <Section title="Named by" note="Once it's written, a yes adds it to that doc, and a no goes on to the next.">
          <Flow g={g} steps={doc.namedBy} link={link} doc={false} />
        </Section>
      ) : null}
    </>
  );
}

/* Whether a doc still stands, then whether each of its fields does. */
export function RevisitingTab({ g, doc, link }: { g: GuideResource; doc: GuideDoc; link: LinkTo }) {
  const revisiting = doc.revisiting ?? [];
  const fields = fieldsRevisited(doc);
  return (
    <>
      {revisiting.length ? (
        <Section title="Does it still stand?" note="Ask each question in order. The first yes decides, and every no goes on to the next.">
          <Flow g={g} steps={revisiting} link={link} end="it still stands. Then revisit its fields." />
        </Section>
      ) : null}
      {fields.length ? (
        <Section title="Its fields" count={fields.length} note="Whether each still holds, in the order they're written.">
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {fields.map((f) => (
              <Box component="article" key={f.name} aria-label={f.name} sx={[guideCardSx, readingSx]}>
                <FieldName g={g} field={f} link={link} />
                <Box sx={{ mt: 1.5 }}>
                  <Flow g={g} steps={f.revisiting!} field={termOf(g, f)} link={link} doc={false} inset />
                </Box>
              </Box>
            ))}
          </Box>
        </Section>
      ) : null}
    </>
  );
}

/* A field's term, whose values its steps choose between. */
const termOf = (g: GuideResource, f: GuideField) => (f.term ? (g.terms[f.term] ?? null) : null);

/* A field's name, as it's written in frontmatter, and the word for it, linked, where it has one. */
function FieldName({ g, field, link }: { g: GuideResource; field: GuideField; link: LinkTo }) {
  return (
    <Box component="h3" sx={{ m: 0, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
      <Box
        component="code"
        sx={{
          px: 0.75,
          py: "1px",
          fontFamily: "fontFamilyMono",
          fontSize: 13.5,
          fontWeight: 600,
          color: "primary.main",
          bgcolor: "surface.accentSoft",
          borderRadius: "5px",
        }}
      >
        {field.name}
      </Box>
      {field.term && field.term !== field.name ? (
        <Box component="a" href={link(field.term)} sx={{ fontSize: 13, fontWeight: 500, color: "text.secondary", "&:hover": { color: "primary.main" } }}>
          {g.terms[field.term]?.name ?? field.term}
        </Box>
      ) : null}
    </Box>
  );
}

/* A row of a ruled card: its label, then what it says, side by side where there's room. */
const ruledRowSx: SystemStyleObject<Theme> = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "150px minmax(0, 1fr)" },
  columnGap: 2.5,
  rowGap: 0.5,
  px: { xs: 1.75, sm: 2.25 },
  py: 1.75,
  "& + &": { borderTop: 1, borderColor: "divider" },
};

const rowLabelSx: SystemStyleObject<Theme> = { pt: "2px", fontSize: 13, fontWeight: 650, color: "text.secondary" };

/* A small heading inside a card, over its flowchart. */
const innerHeadSx: SystemStyleObject<Theme> = { typography: "overline", color: "text.disabled" };

const innerNoteSx: SystemStyleObject<Theme> = { mb: 1, fontSize: 13, color: "text.secondary" };
