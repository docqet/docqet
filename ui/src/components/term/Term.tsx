import Box from "@mui/material/Box";
import type { ReactNode } from "react";
import { DetailsPopover, usePopoversOff } from "../popovers/DetailsPopover";
import { TermDetails } from "../popovers/TermDetails";
import { entryOf, humanize, useGuide, wordsOf, type TermRef } from "../../guide";

/*
 * One of Docqet's words where it labels something, such as a heading or a
 * kind, underlined with dots, opening what it means, from the guide, on
 * hover, focus or tap. `id` is the guide's: a term, as `gap`, or one of its
 * values, as `impact/blocking`. By default it reads as the word's own name,
 * or its ID in words until the guide is read. `focusable={false}` inside a
 * button or link, which already takes focus; `hoverOnly` where a tap does
 * something else, such as a fold's heading.
 * docqet:implements capability:look-up-a-docqet-word
 */
export function Term({ id, children, focusable = true, hoverOnly = false }: { id: TermRef; children?: ReactNode; focusable?: boolean; hoverOnly?: boolean }) {
  const label = children ?? <TermName id={id} />;
  /* Where popovers are off, as in tabs, the word reads plainly, with no dots. */
  if (usePopoversOff()) return <>{label}</>;
  return (
    <DetailsPopover hoverOnly={hoverOnly} interactive title={<TermDetails id={id} />}>
      <Box
        component="span"
        tabIndex={focusable && !hoverOnly ? 0 : undefined}
        sx={{
          cursor: "help",
          textDecoration: "underline dotted",
          textDecorationColor: "color-mix(in srgb, currentColor 45%, transparent)",
          textDecorationThickness: "1px",
          textUnderlineOffset: "3px",
          borderRadius: "2px",
          "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
        }}
      >
        {label}
      </Box>
    </DetailsPopover>
  );
}

/* A word's name, as the guide has it, or its ID in words until then. */
function TermName({ id }: { id: TermRef }) {
  const { guide } = useGuide();
  const entry = guide ? entryOf(guide, id) : null;
  return <>{entry ? wordsOf(entry).name : humanize(id)}</>;
}
