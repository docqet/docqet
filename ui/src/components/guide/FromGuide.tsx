import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import type { ReactNode } from "react";
import { useDelayed } from "../ReadFallback";
import { useGuideOnOpen, wordsFor, type TermRef } from "../../guide";
import type { GuideTerm, GuideValue } from "../../services/docqet/guide";

/*
 * What the guide says of a word or a value, inside something that defines
 * it, such as a figure's popover: `children` shows it once it's read. Until
 * then a small spinner holds its place, after a moment so a quick read
 * doesn't flash; if the read failed, it says so. A word the guide doesn't
 * have shows nothing.
 */
export function FromGuide({ of, children }: { of: TermRef; children: (words: GuideTerm | GuideValue) => ReactNode }) {
  const { guide, failed } = useGuideOnOpen();
  const waiting = useDelayed(!guide && !failed);
  if (guide) {
    const words = wordsFor(guide, of);
    return words ? <>{children(words)}</> : null;
  }
  if (failed)
    return (
      <Box component="span" sx={{ color: "text.secondary", fontStyle: "italic" }}>
        Couldn&rsquo;t load what this means.
      </Box>
    );
  return (
    <Box component="span" aria-busy="true" sx={{ display: "inline-flex", alignItems: "center", minHeight: "1.5em", verticalAlign: "middle" }}>
      {waiting ? <CircularProgress size={12} aria-label="Loading what this means" /> : null}
    </Box>
  );
}

/* A word's or a value's one-sentence summary, from the guide. */
export const GuideSummary = ({ of }: { of: TermRef }) => <FromGuide of={of}>{(w) => w.summary}</FromGuide>;
