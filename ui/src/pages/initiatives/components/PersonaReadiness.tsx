// docqet:implements capability:narrow-to-an-initiative
import Skeleton from "@mui/material/Skeleton";
import { ReadinessMark } from "../../../components/Readiness";
import { ReadFallback } from "../../../components/ReadFallback";
import { useStatusFor } from "../../../model";
import { startedOf, type DocqetState } from "../../../state";

/*
 * How ready an initiative's work is for one of the personas it's for, from
 * its capabilities that serve them, as a bare pie small enough to sit after
 * the persona's name in the rail. It's in a link there, so it opens its
 * details on hover only. Nothing while it's read, and nothing when none of
 * those capabilities is started, since the rail has no room to say so.
 */
export function PersonaReadiness({ state, persona, initiative, of }: { state: DocqetState; persona: string; initiative: string; of: string }) {
  const read = useStatusFor(state, `persona:${persona}`, initiative);
  if (!read.data) return <ReadFallback read={read} what="readiness" inline skeleton={<Skeleton variant="circular" width={18} height={18} />} />;
  if (!startedOf(read.data.readiness)) return null;
  return <ReadinessMark readiness={read.data.readiness} of={of} size={18} inButton bare />;
}
