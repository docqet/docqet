import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import type { ReactNode } from "react";
import { DetailsCard, DetailsEyebrow } from "./DetailsPopover";
import { termIcon } from "../term/termIcon";
import { GuideMarkdown } from "../guide/GuideMarkdown";
import { useDelayed } from "../ReadFallback";
import { entryOf, humanize, useGuideOnOpen, wordsOf, type TermRef } from "../../guide";
import { termHref } from "../../routes";

/* The popover's heading: what the word is part of, if anything, then its mark and name. */
function Heading({ within, icon, name }: { within: string | null; icon: ReactNode; name: string }) {
  return (
    <>
      {within ? <Box sx={{ mt: 0.5, fontSize: "0.92em", fontWeight: 600, color: "text.secondary" }}>{within}</Box> : null}
      <Box sx={{ mt: within ? 0.25 : 0.5, display: "flex", alignItems: "center", gap: 1, fontSize: "1.12em", fontWeight: 700, lineHeight: 1.3 }}>
        {icon ? (
          <Box component="span" aria-hidden sx={{ display: "inline-flex", flex: "none" }}>
            {icon}
          </Box>
        ) : null}
        {name}
      </Box>
    </>
  );
}

/*
 * What one of Docqet's words means, from the guide: what it's part of, if
 * anything, its mark and name, its summary, and a link to its page in the
 * guide, where the rest of it is. A value, as `impact/blocking`, is part of
 * its term, and links to its place on the term's page. While the guide
 * loads, a spinner holds the summary's place; if the read failed, it says
 * so, and opening it again reads again. The content of Term's popover.
 * docqet:implements capability:look-up-a-docqet-word
 */
export function TermDetails({ id }: { id: TermRef }) {
  const { guide, failed } = useGuideOnOpen();
  const waiting = useDelayed(!guide && !failed);
  const icon = termIcon(id);
  const entry = guide ? entryOf(guide, id) : null;
  const words = entry ? wordsOf(entry) : null;
  const parent = entry ? (entry.value ? entry.term : entry.term.within ? guide!.terms[entry.term.within] : undefined) : undefined;
  return (
    <DetailsCard card>
      <DetailsEyebrow>What&rsquo;s this?</DetailsEyebrow>
      <Heading within={parent?.name ?? null} icon={icon} name={words?.name ?? humanize(id)} />
      {words ? (
        <Box sx={{ mt: 1 }}>
          <GuideMarkdown text={words.summary} link={termHref} inline />
        </Box>
      ) : (
        <Box aria-busy={!guide && !failed} sx={{ mt: 1, minHeight: 40, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {guide ? (
            <Box sx={{ flex: 1, color: "text.secondary" }}>Docqet&rsquo;s guide doesn&rsquo;t say what this means.</Box>
          ) : failed ? (
            <Box sx={{ flex: 1, color: "text.secondary" }}>Couldn&rsquo;t load what this means. Open it again to try again.</Box>
          ) : waiting ? (
            <CircularProgress size={20} aria-label="Loading what this means" />
          ) : null}
        </Box>
      )}
      <Box
        component="a"
        href={termHref(id)}
        sx={{
          display: "block",
          mt: 1.5,
          pt: 1,
          borderTop: 1,
          borderColor: "divider",
          color: "primary.main",
          textDecoration: "none",
          "&:hover": { textDecoration: "underline" },
        }}
      >
        More in the guide →
      </Box>
    </DetailsCard>
  );
}
