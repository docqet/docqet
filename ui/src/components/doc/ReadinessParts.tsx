// docqet:implements capability:view-readiness
import { ReadinessMark } from "../Readiness";
import type { FigureOf } from "../popovers/FigureParts";
import { startedOf, type DocqetState } from "../../state";
import { useStatusFor } from "../../model";
import Skeleton from "@mui/material/Skeleton";
import { ReadFallback } from "../ReadFallback";

/*
 * The readiness of the capabilities `forRef` names, as the server works it
 * out, within `initiative` when given: nothing while it's read, and with
 * `started`, nothing unless something in them is started.
 */
export function ReadinessFor({
  state,
  forRef,
  initiative,
  of,
  started = false,
}: {
  state: DocqetState;
  forRef: string;
  initiative?: string;
  of: FigureOf;
  started?: boolean;
}) {
  const read = useStatusFor(state, forRef, initiative);
  if (!read.data) return <ReadFallback read={read} what="readiness" inline skeleton={<Skeleton variant="rounded" width={120} height={22} />} />;
  if (started && !startedOf(read.data.readiness)) return null;
  return <ReadinessMark readiness={read.data.readiness} of={of} />;
}
