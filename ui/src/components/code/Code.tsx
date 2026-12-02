import Box from "@mui/material/Box";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { useMemo } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { hljsSx, languageOf, lowlight } from "./highlight";

/* The whitespace every line that isn't blank starts with, so a block from deep in a file reads from the left. */
function sharedIndent(lines: string[]): string {
  let shared: string | null = null;
  for (const line of lines) {
    if (!line.trim()) continue;
    const lead = line.slice(0, line.length - line.trimStart().length);
    if (shared === null) shared = lead;
    else {
      let i = 0;
      while (i < shared.length && i < lead.length && shared[i] === lead[i]) i++;
      shared = shared.slice(0, i);
    }
  }
  return shared ?? "";
}

/*
 * Lines of a file, highlighted in its language by its name, beside their
 * line numbers from `first`, unframed, for the card they're in to frame.
 * The highlighting builds elements, never HTML, so code read from anywhere
 * can't run.
 */
export function Code({ file, lines, first }: { file: string; lines: string[]; first: number }) {
  const body = useMemo(() => {
    const indent = sharedIndent(lines);
    const text = lines.map((l) => (l.startsWith(indent) ? l.slice(indent.length) : l)).join("\n");
    return toJsxRuntime(lowlight.highlight(languageOf(file), text), { Fragment, jsx, jsxs });
  }, [file, lines]);
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "auto minmax(0, 1fr)",
        fontFamily: "fontFamilyMono",
        fontSize: 12.5,
        lineHeight: 1.65,
        "& pre": { m: 0, py: 1.25, font: "inherit", tabSize: 4 },
      }}
    >
      <Box
        component="pre"
        aria-hidden
        sx={{
          minWidth: "3.5em",
          px: 1.5,
          textAlign: "right",
          color: "text.disabled",
          userSelect: "none",
          bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 2%, transparent)`,
          borderRight: 1,
          borderColor: "divider",
        }}
      >
        {lines.map((_, i) => first + i).join("\n")}
      </Box>
      <Box component="pre" sx={{ px: 2, overflowX: "auto", color: "text.primary", ...hljsSx }}>
        <code>{body}</code>
      </Box>
    </Box>
  );
}
