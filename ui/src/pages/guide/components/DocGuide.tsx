import { useId, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { GuideMarkdown } from "../../../components/guide/GuideMarkdown";
import { plainName } from "../../../guide";
import type { GuideDoc, GuideField, GuideResource, GuideTerm } from "../../../services/docqet/guide";
import { Examples, Flow, type LinkTo } from "./Flow";

/*
 * A doc type's or a group's guidance on its word's page: choosing whether
 * to write one, writing each of its fields, and revisiting it, each under a
 * heading that folds it shut. A group has only choosing which it is.
 * docqet:implements capability:decide-what-to-write
 */
export function DocGuide({ g, term, doc, link }: { g: GuideResource; term: GuideTerm; doc: GuideDoc; link: LinkTo }) {
  const name = plainName(term.name);
  const group = !!doc.includes;
  const article = /^[aeiou]/i.test(name) ? "an" : "a";
  const choosing = doc.choosing ?? [];
  const revisiting = doc.revisiting ?? [];
  const ends = choosing.length > 0 && !choosing[choosing.length - 1].otherwise;
  const fieldsRevisited = (doc.fields ?? []).filter((f) => f.revisiting?.length);
  return (
    <Box sx={{ borderTop: 1, borderColor: "divider" }}>
      {choosing.length ? (
        <Fold title={group ? "Choosing which it is" : `Choosing: is it ${article} ${name}?`}>
          {group && doc.includes ? (
            <Box sx={noteSx}>
              The {name} are{" "}
              {doc.includes.map((id, i) => (
                <span key={id}>
                  {i ? (i === doc.includes!.length - 1 ? " and " : ", ") : null}
                  <a href={link(id)}>{plainName(g.terms[id]?.name ?? id)}</a>
                </span>
              ))}
              .
            </Box>
          ) : null}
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
        </Fold>
      ) : null}
      {!group && (doc.prose?.length || doc.links || doc.fields?.length || doc.body || doc.namedBy?.length) ? (
        <Fold title="Writing">
          <Writing g={g} doc={doc} link={link} />
        </Fold>
      ) : null}
      {revisiting.length || fieldsRevisited.length ? (
        <Fold title="Revisiting: does it still stand?">
          {revisiting.length ? <Flow g={g} steps={revisiting} link={link} end="it still stands. Then revisit its fields." /> : null}
          {fieldsRevisited.map((f) => (
            <Box key={f.name} sx={{ mt: 2 }}>
              <FieldName g={g} field={f} link={link} />
              <Box sx={{ mt: 1 }}>
                <Flow g={g} steps={f.revisiting!} field={termOf(g, f)} link={link} doc={false} />
              </Box>
            </Box>
          ))}
        </Fold>
      ) : null}
    </Box>
  );
}

/* A field's term, whose values its steps choose between. */
const termOf = (g: GuideResource, f: GuideField) => (f.term ? (g.terms[f.term] ?? null) : null);

/* Whose words to use, from every doc's down to its own; each field, in the order they're written; then the body. */
function Writing({ g, doc, link }: { g: GuideResource; doc: GuideDoc; link: LinkTo }) {
  return (
    <>
      {doc.prose?.map((p) => (
        <Box key={p.from} sx={{ mb: 1.5 }}>
          <Box sx={subheadSx}>
            {p.from === "every doc" ? "Every doc" : (g.terms[p.from]?.name.split(" · ")[0] ?? p.from)}
            {p.kind ? `, for ${p.kind} ones` : null}
          </Box>
          <GuideMarkdown text={p.text} link={link} />
          <Examples examples={p.examples} link={link} />
        </Box>
      ))}
      {doc.links ? (
        <Box sx={{ mb: 1.5 }}>
          <Box sx={subheadSx}>Links</Box>
          <GuideMarkdown text={doc.links} link={link} />
        </Box>
      ) : null}
      {doc.fields?.length ? (
        <>
          <Box sx={[subheadSx, { mt: 2.5 }]}>Fields, in the order they&rsquo;re written</Box>
          <Box component="dl" sx={{ m: 0 }}>
            {doc.fields.map((f) => (
              <Box key={f.name} sx={{ py: 1.25, borderTop: 1, borderColor: "divider" }}>
                <Box component="dt">
                  <FieldName g={g} field={f} link={link} />
                </Box>
                <Box component="dd" sx={{ m: 0, mt: 0.5 }}>
                  {f.writing ? <GuideMarkdown text={f.writing} link={link} /> : null}
                  <Examples examples={f.examples} link={link} />
                  {f.choosing?.length ? (
                    <Box sx={{ mt: 1.25 }}>
                      <Box sx={noteSx}>
                        {f.values?.length ? "Choose it: a yes is its value, a no goes on." : "Fill it in: a yes adds what it says, a no goes on."}
                      </Box>
                      <Flow g={g} steps={f.choosing} field={termOf(g, f)} link={link} doc={false} />
                    </Box>
                  ) : null}
                </Box>
              </Box>
            ))}
          </Box>
        </>
      ) : null}
      {doc.body ? (
        <Box sx={{ mt: 2.5 }}>
          <Box sx={subheadSx}>Body</Box>
          <GuideMarkdown text={doc.body.writing} link={link} />
          <Examples examples={doc.body.examples} link={link} />
        </Box>
      ) : null}
      {doc.namedBy?.length ? (
        <Box sx={{ mt: 2.5 }}>
          <Box sx={subheadSx}>Named by</Box>
          <Box sx={noteSx}>Once it&rsquo;s written, a yes adds it to that doc, a no goes on.</Box>
          <Flow g={g} steps={doc.namedBy} link={link} doc={false} />
        </Box>
      ) : null}
    </>
  );
}

/* A field's name, as it's written in frontmatter, and the word for it, linked, where it has one. */
function FieldName({ g, field, link }: { g: GuideResource; field: GuideField; link: LinkTo }) {
  return (
    <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
      <Box component="code" sx={{ fontFamily: "monospace", fontSize: "0.95em", fontWeight: 650 }}>
        {field.name}
      </Box>
      {field.term && field.term !== field.name ? (
        <Box component="a" href={link(field.term)} sx={{ fontSize: "0.9em", color: "text.secondary" }}>
          {g.terms[field.term]?.name ?? field.term}
        </Box>
      ) : null}
    </Box>
  );
}

/* Guidance folding open and shut from its heading. */
/* Open at first, since its word's page is where someone comes to read it; folding it shuts what they've read. */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const id = useId();
  return (
    <Box sx={{ borderBottom: 1, borderColor: "divider", "&:last-of-type": { borderBottom: 0 } }}>
      <Box component="h4" sx={{ m: 0 }}>
        <Box component="button" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} sx={foldButtonSx}>
          <ExpandMoreRoundedIcon sx={{ fontSize: 20, color: "text.disabled", transition: "transform 150ms", transform: open ? "none" : "rotate(-90deg)" }} />
          {title}
        </Box>
      </Box>
      {open ? (
        <Box id={id} sx={{ pb: 2, pl: { xs: 0, sm: 3.5 } }}>
          {children}
        </Box>
      ) : null}
    </Box>
  );
}

const foldButtonSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 1,
  width: "100%",
  py: 1.25,
  px: 0,
  font: "inherit",
  fontSize: 14,
  fontWeight: 650,
  textAlign: "left",
  color: "text.primary",
  bgcolor: "transparent",
  border: 0,
  borderRadius: "4px",
  cursor: "pointer",
  "&:hover": { color: "primary.main" },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
};

const subheadSx: SystemStyleObject<Theme> = {
  mb: 0.5,
  fontSize: "0.8em",
  fontWeight: 650,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: "text.secondary",
};

const noteSx: SystemStyleObject<Theme> = { mb: 1.25, color: "text.secondary", "& a": { color: "primary.main" } };
