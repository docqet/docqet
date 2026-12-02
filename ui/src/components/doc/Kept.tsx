import type { ReactNode } from "react";
import { plural } from "../names";
import { Stat } from "../shell/layout";

/*
 * The two figures that lead a rule's or constraint's page, the same on
 * both: how many things keep to it, and how many of those with evidence;
 * and how many known gaps say it isn't held yet.
 */

/* What keeps to it, in a few words, with how much of it has evidence. Nothing keeping to it is a warning. */
export function KeptByStat({ value, kept, evidenced, href }: { value: ReactNode; kept: number; evidenced: number; href?: string }) {
  return (
    <Stat
      label="Kept by"
      value={kept ? value : "Nothing yet"}
      note={
        !kept
          ? "Nothing says it keeps to it"
          : !evidenced
            ? "On trust: nothing points at it as evidence"
            : evidenced === kept
              ? kept === 1
                ? "With evidence"
                : "All with evidence"
              : `${evidenced} of ${kept} with evidence`
      }
      tone={kept ? undefined : "warn"}
      href={kept ? href : undefined}
    />
  );
}

/* How many known gaps say it isn't held, and by how many capabilities that follow it. */
export function KnownGapsStat({ gaps, notHeld, href }: { gaps: number; notHeld: number; href?: string }) {
  return (
    <Stat
      label="Known gaps"
      term="gap"
      value={gaps}
      note={gaps ? `Not held yet by ${plural(notHeld, "capability", "capabilities")}` : "No gap says it isn't held"}
      tone={gaps ? "warn" : undefined}
      href={gaps ? href : undefined}
    />
  );
}
