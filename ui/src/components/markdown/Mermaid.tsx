import { useEffect, useId, useState } from "react";
import Box from "@mui/material/Box";
import { useColorScheme } from "@mui/material/styles";
import { Enlarge } from "./Enlarge";

/*
 * A Mermaid diagram, from a ```mermaid code block in a doc's Markdown, drawn
 * in the light or dark scheme showing. Mermaid is large, so it's loaded the
 * first time a diagram shows, not with the page. Until it's drawn, and if it
 * can't be, the block shows as written, as code, so nothing the author wrote
 * is lost.
 *
 * A diagram fits the column, and opens large (Enlarge) to read a big one.
 *
 * Mermaid's strict security level keeps a diagram's text from running script
 * or adding HTML: its labels are text, and its click handlers are off.
 */

type Scheme = "light" | "dark";

let loading: Promise<typeof import("mermaid").default> | null = null;
let ready: Scheme | null = null;

/* Mermaid, set up for `scheme`. It's set up once per scheme, as its settings are global. */
async function load(scheme: Scheme) {
  loading ??= import("mermaid").then((m) => m.default);
  const mermaid = await loading;
  if (ready !== scheme) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      suppressErrorRendering: true,
      theme: scheme === "dark" ? "dark" : "neutral",
      fontFamily: '"Geist Variable", system-ui, sans-serif',
    });
    ready = scheme;
  }
  return mermaid;
}

/* Diagrams draw one at a time: Mermaid's settings and scratch space are shared, so two at once could take each other's. */
let queue: Promise<unknown> = Promise.resolve();

/*
 * Mermaid writes a diagram's own width as a max-width on 100%: this makes it
 * its width, so it can be shown at its own size, and fit to the space with
 * CSS. Its viewBox keeps its height in proportion.
 */
function atOwnSize(svg: string): string {
  return svg.replace(/<svg\b[^>]*>/, (tag) => {
    const own = /max-width:\s*([\d.]+)px/.exec(tag)?.[1];
    return own ? tag.replace(/\swidth="100%"/, ` width="${own}"`).replace(/max-width:\s*[\d.]+px;?/, "") : tag;
  });
}

function draw(id: string, source: string, scheme: Scheme): Promise<string> {
  const next = queue.then(async () => atOwnSize((await (await load(scheme)).render(id, source)).svg));
  queue = next.catch(() => undefined);
  return next;
}

export function Mermaid({ source }: { source: string }) {
  const { colorScheme } = useColorScheme();
  const scheme: Scheme = colorScheme === "dark" ? "dark" : "light";
  /* Mermaid uses the id as an element id and in CSS selectors, where useId's colons can't go. */
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [drawn, setDrawn] = useState<{ svg: string; source: string; scheme: Scheme } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    draw(id, source, scheme).then(
      (svg) => live && (setDrawn({ svg, source, scheme }), setError(null)),
      (e: unknown) => live && (setDrawn(null), setError(e instanceof Error ? e.message : String(e))),
    );
    return () => {
      live = false;
    };
  }, [id, source, scheme]);

  /* A diagram drawn for an earlier scheme or source stays until its replacement is ready, so the page doesn't jump. */
  if (drawn && !error)
    return (
      <Enlarge label="Diagram" picture large={<Box component="span" role="img" sx={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: drawn.svg }} />}>
        <Box
          component="span"
          className="mermaid"
          role="img"
          sx={{ display: "block", m: "4px 0 12px", "& svg": { display: "block", mx: "auto", maxWidth: "100%", height: "auto" } }}
          /* Mermaid's own output at its strict level, sanitized by it. */
          dangerouslySetInnerHTML={{ __html: drawn.svg }}
        />
      </Enlarge>
    );
  return (
    <>
      <pre>
        <code>{source}</code>
      </pre>
      {error ? (
        <Box component="p" sx={{ mt: "-4px", fontSize: 12.5, color: "text.secondary" }}>
          This diagram couldn't be drawn: {error.split("\n")[0]}
        </Box>
      ) : null}
    </>
  );
}
