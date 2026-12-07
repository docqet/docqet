import { type ReactNode } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { Markdown, linkButtonSx, type Go } from "./markdown/Markdown";
import { docHref } from "../routes";
import { conceptLinked, type Decision, type Tradeoff, type Written } from "../state";

/*
 * What a doc says, as the spec splits it: its frontmatter fields, which have a
 * set meaning and so a set place, here; and its body, free Markdown that's
 * shown apart from them, as more about it (see design/markdown).
 */

export type { Go } from "./markdown/Markdown";

/* A small outlined pill naming what something is, such as "Rule" or a quality and level. */
export const tagSx: SystemStyleObject<Theme> = {
  px: "7px",
  fontSize: 11,
  fontWeight: 600,
  lineHeight: "18px",
  color: "text.secondary",
  border: 1,
  borderColor: "surface.borderStrong",
  borderRadius: 999,
};

/* A name standing out in a list, such as a decision's name or what a concept isn't to be confused with. */
const nameSx: SystemStyleObject<Theme> = { fontWeight: 650, color: "text.primary", overflowWrap: "anywhere" };

/* A text value from frontmatter, as Markdown, with links resolved from the doc it's in, with no space around it. */
export function Text({ from, text, go }: { from: Written; text: string; go: Go }) {
  return <Markdown text={text} from={from} go={go} sx={{ mt: 0 }} />;
}

/* A tradeoff's own page. */
export const tradeoffHref = (t: Tradeoff) => docHref("tradeoff", t.id);

/* An open decision's own page. */
export const decisionHref = (d: Decision) => docHref("decision", d.id);

/* A labelled field: what it is, then what it says. `wide` takes a whole row where fields sit side by side. */
export type Facet = { label: string; node: ReactNode; wide?: boolean };

/*
 * The fields a declaration has, by its type, labelled, in the spec's order:
 * part of what it is, so they show with its name and description, never with its
 * body.
 */
export function facets(kind: string, f: Written, go: Go): Facet[] {
  const out: Facet[] = [];
  const text = (label: string, value: string | null | undefined, wide = false) => {
    if (value?.trim()) out.push({ label, node: <Text from={f} text={value} go={go} />, wide });
  };
  if (kind === "rule") {
    text("Why", f.why);
  } else if (kind === "constraint") {
    /* Where it comes from is in its page's header, with the documents it cites. */
    text("Why", f.why);
  } else if (kind === "concept") {
    if (f.confusedWith?.length)
      out.push({
        label: "Not to be confused with",
        wide: true,
        node: (
          <Box component="ul" sx={{ display: "grid", gap: 1, minWidth: 0 }}>
            {f.confusedWith.map((c, i) => {
              const to = c.concept ? conceptLinked(go.state, c.concept) : undefined;
              return (
                <Box component="li" key={i} sx={{ display: "grid", gap: "2px", minWidth: 0 }}>
                  {to ? (
                    <Box
                      component="button"
                      type="button"
                      onClick={() => go.onConcept(to.id)}
                      sx={[linkButtonSx, nameSx, { justifySelf: "start", textAlign: "left" }]}
                    >
                      {to.name}
                    </Box>
                  ) : (
                    <Box component="strong" sx={nameSx}>
                      {c.term ?? c.concept}
                    </Box>
                  )}
                  <Text from={f} text={c.summary} go={go} />
                </Box>
              );
            })}
          </Box>
        ),
      });
  }
  return out;
}

/*
 * Fields as cards side by side, each as wide as it needs, a wide one taking a
 * whole row; or, with `stacked`, as in the side panel, one under another,
 * with no cards.
 */
export function Facets({ items, stacked = false }: { items: Facet[]; stacked?: boolean }) {
  if (!items.length) return null;
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: stacked ? "minmax(0, 1fr)" : "repeat(auto-fill, minmax(min(260px, 100%), 1fr))",
        gap: stacked ? 1.75 : 1.5,
        mt: stacked ? 1.75 : undefined,
        minWidth: 0,
      }}
    >
      {items.map((item) => (
        <Box
          key={item.label}
          sx={[
            { minWidth: 0, "& .markdown": { fontSize: stacked ? 13.5 : 14 } },
            !stacked && {
              px: 2,
              py: 1.75,
              bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 2%, transparent)`,
              border: 1,
              borderColor: "divider",
              borderRadius: "10px",
            },
            !stacked && item.wide === true && { gridColumn: "1 / -1" },
          ]}
        >
          <Box component="span" sx={{ display: "block", mb: stacked ? 0.75 : 1, typography: "overline", color: "text.disabled" }}>
            {item.label}
          </Box>
          {item.node}
        </Box>
      ))}
    </Box>
  );
}
