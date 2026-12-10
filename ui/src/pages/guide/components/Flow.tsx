import Box from "@mui/material/Box";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import type { ReactNode } from "react";
import { GuideMarkdown } from "../../../components/guide/GuideMarkdown";
import { plainName, type TermRef } from "../../../guide";
import { guideCardSx, readingSx } from "./guideParts";
import type { GuideExample, GuideResource, GuideStep, GuideTerm } from "../../../services/docqet/guide";

/*
 * How the guide's choosing and revisiting read on the Guide page: a numbered
 * flowchart of yes-or-no questions on a card, the first yes deciding, each
 * with what a yes means and, under it, why; and at the end, set apart as
 * where it lands, what every no means. Examples show what to write, with
 * what's often written instead and why. Worded as `docqet guide` words it.
 * docqet:implements capability:decide-what-to-write
 */

/* Where a link to a term or value goes, on this tab or another. */
export type LinkTo = (ref: TermRef) => string;

/* The article before a word: "a gap", "an open decision". */
const articleOf = (word: string) => (/^[aeiou]/i.test(word) ? "an" : "a");

/* A word as a link to it in the guide. */
function TermLink({ to, link, children }: { to: TermRef; link: LinkTo; children: ReactNode }) {
  return (
    <Box component="a" href={link(to)} sx={{ color: "primary.main", fontWeight: 600, textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
      {children}
    </Box>
  );
}

/*
 * What an answer names: writing nothing, asking a person, leaving the field
 * out, one of the field's values, or a doc type or group, linked.
 */
function Answer({ g, to, field, link, doc }: { g: GuideResource; to: string; field: GuideTerm | null; link: LinkTo; doc: boolean }) {
  if (to === "nothing") return <>write nothing{doc ? ", or delete it" : ""}</>;
  if (to === "ask") return <>ask a person, since it&rsquo;s theirs to choose</>;
  if (to === "none") return <>leave it out</>;
  if (field) {
    const value = field.values?.find((v) => v.id === to);
    return value ? (
      <TermLink to={`${field.id}/${to}`} link={link}>
        {value.name}
      </TermLink>
    ) : (
      <code>{to}</code>
    );
  }
  const term = g.terms[to];
  if (!term) return <code>{to}</code>;
  const name = plainName(term.name);
  return term.doc?.includes ? (
    <>
      it&rsquo;s one of the{" "}
      <TermLink to={to} link={link}>
        {name}
      </TermLink>
    </>
  ) : (
    <>
      it&rsquo;s {articleOf(name)}{" "}
      <TermLink to={to} link={link}>
        {name}
      </TermLink>
    </>
  );
}

/* A small label before an answer: Yes, or, on the flowchart's last row, Every no. */
function Label({ children, end = false }: { children: ReactNode; end?: boolean }) {
  return (
    <Box
      component="span"
      sx={{
        flex: "none",
        px: 0.75,
        fontSize: 11.5,
        fontWeight: 700,
        lineHeight: "20px",
        whiteSpace: "nowrap",
        borderRadius: "4px",
        color: end ? "primary.main" : "success.main",
        bgcolor: (t) => `color-mix(in srgb, ${end ? t.vars.palette.primary.main : t.vars.palette.success.main} 14%, transparent)`,
      }}
    >
      {children}
    </Box>
  );
}

/* A step's number, in a small circle on the flowchart's line. */
const numberSx: SystemStyleObject<Theme> = {
  position: "absolute",
  left: 0,
  top: 0,
  width: 26,
  height: 26,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 12,
  fontWeight: 700,
  fontVariantNumeric: "tabular-nums",
  color: "primary.main",
  bgcolor: "surface.accentSoft",
  border: 1,
  borderColor: (t) => `color-mix(in srgb, ${t.vars.palette.primary.main} 25%, transparent)`,
  borderRadius: "50%",
};

/* A faint panel inside a card, for a flowchart that's part of something bigger, such as a field. */
const insetSx: SystemStyleObject<Theme> = {
  px: { xs: 1.5, sm: 2 },
  py: 1.75,
  borderRadius: "8px",
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 3%, transparent)`,
};

/*
 * Steps, in order: each question, numbered, then what a yes means. `field`
 * is the term of the field they choose, for a value with no question of its
 * own, which asks whether that value's summary holds. `end` is what every no
 * means when the steps don't say: "it's a gap".
 */
export function Flow({
  g,
  steps,
  field = null,
  link,
  doc = true,
  end,
  inset = false,
}: {
  g: GuideResource;
  steps: GuideStep[];
  field?: GuideTerm | null;
  link: LinkTo;
  /* Whether the steps decide about a whole doc, where writing nothing also means deleting what's there. */
  doc?: boolean;
  end?: ReactNode;
  /* Drawn as a faint panel inside a card, rather than as a card of its own. */
  inset?: boolean;
}) {
  const asked = steps.filter((s) => !s.otherwise);
  const otherwise = steps.find((s) => s.otherwise);
  return (
    <Box component="ol" sx={[inset ? insetSx : guideCardSx, readingSx, { m: 0, listStyle: "none" }]}>
      {asked.map((s, i) => (
        <Box
          component="li"
          key={i}
          sx={{
            position: "relative",
            pl: 5,
            pb: 2.5,
            /* The flowchart's line, from this question down to the next. */
            "&::before": { content: '""', position: "absolute", left: 12.5, top: 30, bottom: 4, borderLeft: 1, borderColor: "divider" },
          }}
        >
          <Box component="span" aria-hidden sx={numberSx}>
            {i + 1}
          </Box>
          <Box sx={{ pt: "2px", fontSize: 15, fontWeight: 600, lineHeight: 1.5, color: "text.primary" }}>
            {s.ask ? (
              <GuideMarkdown text={s.ask} link={link} inline />
            ) : (
              <>
                <Box component="span" sx={{ color: "text.secondary", fontWeight: 500 }}>
                  Is this so?{" "}
                </Box>
                {field?.values?.find((v) => v.id === s.value)?.summary ?? s.value}
              </>
            )}
          </Box>
          <Box sx={{ mt: 0.75, display: "flex", alignItems: "baseline", gap: 1 }}>
            <Label>Yes</Label>
            <Box sx={{ minWidth: 0 }}>
              <YesText g={g} step={s} field={field} link={link} doc={doc} />
            </Box>
          </Box>
          {s.why ? (
            <Box sx={{ mt: 0.5, fontSize: 13.5, color: "text.secondary" }}>
              <GuideMarkdown text={s.why} link={link} inline />
            </Box>
          ) : null}
          <Examples examples={s.examples} link={link} />
        </Box>
      ))}
      {otherwise || end ? (
        <Box
          component="li"
          sx={{
            display: "flex",
            alignItems: "baseline",
            flexWrap: { xs: "wrap", sm: "nowrap" },
            gap: 1,
            px: 1.5,
            py: 1.25,
            bgcolor: "surface.accentSoft",
            borderRadius: "8px",
          }}
        >
          <Label end>Every no</Label>
          <Box sx={{ minWidth: 0, fontWeight: 550 }}>
            {otherwise ? (
              <>
                <Answer g={g} to={otherwise.otherwise!} field={field} link={link} doc={doc} />.
                {otherwise.why ? (
                  <Box component="span" sx={{ fontWeight: 400, color: "text.secondary" }}>
                    {" "}
                    <GuideMarkdown text={otherwise.why} link={link} inline />
                  </Box>
                ) : null}
                <Examples examples={otherwise.examples} link={link} />
              </>
            ) : (
              end
            )}
          </Box>
        </Box>
      ) : null}
    </Box>
  );
}

/* What a yes means: what to do, then where it goes instead or what value it is. Why is said under it. */
function YesText({ g, step, field, link, doc }: { g: GuideResource; step: GuideStep; field: GuideTerm | null; link: LinkTo; doc: boolean }) {
  const parts: ReactNode[] = [];
  if (step.to?.length) parts.push(<LinkFields key="to" g={g} to={step.to} link={link} />);
  if (step.do) parts.push(<GuideMarkdown key="do" text={step.do.replace(/\.$/, "")} link={link} inline />);
  if (step.instead && !(step.instead === "nothing" && step.do)) parts.push(<Answer key="to" g={g} to={step.instead} field={null} link={link} doc={doc} />);
  else if (!step.instead && step.value) parts.push(<Answer key="to" g={g} to={step.value} field={field} link={link} doc={doc} />);
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {i ? ". Then " : null}
          {p}
        </span>
      ))}
      {parts.length ? "." : null}
    </>
  );
}

/*
 * Where a yes adds a doc, from link fields given as `<type>.<field>`: "Add
 * it to that capability's follows", or "that mechanism's or component's
 * respects" where the field is the same, each type linked to its term.
 */
function LinkFields({ g, to, link }: { g: GuideResource; to: string[]; link: LinkTo }) {
  const groups: { field: string; types: string[] }[] = [];
  for (const ref of to) {
    const [type, field] = ref.split(".");
    const last = groups[groups.length - 1];
    if (last && last.field === field) last.types.push(type);
    else groups.push({ field, types: [type] });
  }
  return (
    <>
      Add it to{" "}
      {groups.map((gr, i) => (
        <span key={i}>
          {i ? ", and " : null}that{" "}
          {gr.types.map((t, j) => (
            <span key={t}>
              {j ? (j === gr.types.length - 1 ? " or " : ", ") : null}
              <TermLink to={t} link={link}>
                {plainName(g.terms[t]?.name ?? t)}
              </TermLink>
              &rsquo;s
            </span>
          ))}{" "}
          <code>{gr.field}</code>
        </span>
      ))}
    </>
  );
}

/*
 * Examples: what to write, marked right, and where one's given, what's often
 * written instead, marked wrong, and why. One with only what to write reads
 * as "For example".
 */
export function Examples({ examples, link }: { examples?: GuideExample[]; link: LinkTo }) {
  if (!examples?.length) return null;
  return (
    <Box component="ul" sx={{ m: 0, mt: 1, p: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 0.75 }}>
      {examples.map((e, i) =>
        e.wrong ? (
          <Box component="li" key={i} sx={exampleSx}>
            <ExampleLine wrong>
              <GuideMarkdown text={e.wrong} link={link} inline />
            </ExampleLine>
            <ExampleLine>
              <GuideMarkdown text={e.right} link={link} inline />
            </ExampleLine>
            {e.why ? (
              <Box sx={{ mt: 0.5, pl: 3, color: "text.secondary" }}>
                <GuideMarkdown text={e.why} link={link} inline />
              </Box>
            ) : null}
          </Box>
        ) : (
          <Box component="li" key={i} sx={[exampleSx, { color: "text.secondary" }]}>
            <Box component="span" sx={{ fontWeight: 600 }}>
              For example:
            </Box>{" "}
            <Box component="span" sx={{ color: "text.primary" }}>
              <GuideMarkdown text={e.right} link={link} inline />
            </Box>
          </Box>
        ),
      )}
    </Box>
  );
}

const exampleSx: SystemStyleObject<Theme> = {
  px: 1.5,
  py: 1,
  fontSize: 13.5,
  lineHeight: 1.55,
  fontWeight: 400,
  border: 1,
  borderColor: "divider",
  borderRadius: "8px",
  bgcolor: "background.default",
};

/* One side of an example: wrong, marked with a red cross, or right, with a green tick, each named for a screen reader. */
function ExampleLine({ wrong = false, children }: { wrong?: boolean; children: ReactNode }) {
  const Icon = wrong ? CloseRoundedIcon : CheckRoundedIcon;
  return (
    <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
      <Icon aria-hidden sx={{ flex: "none", alignSelf: "center", fontSize: 16, color: wrong ? "error.main" : "success.main" }} />
      <Box component="span" sx={{ minWidth: 0, color: wrong ? "text.secondary" : "text.primary" }}>
        <Box component="span" sx={visuallyHidden}>
          {wrong ? "Wrong: " : "Right: "}
        </Box>
        {children}
      </Box>
    </Box>
  );
}

const visuallyHidden: SystemStyleObject<Theme> = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
};
