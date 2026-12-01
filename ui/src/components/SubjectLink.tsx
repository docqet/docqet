import { Fragment } from "react";
import Box from "@mui/material/Box";
import { CapabilityStability } from "./CapabilityLabel";
import { KIND_NAMES } from "./doc/DocPage";
import { docHref, type DocKind } from "../routes";
import { docOf, onOf, type Capability, type Doc, type DocqetState } from "../state";

/* Its icon and name, bold, in the text around it, lit in the accent on hover. */
const subjectSx = {
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  minWidth: 0,
  fontWeight: 600,
  color: "inherit",
  textDecoration: "none",
  "& svg": { flex: "none", width: 15, height: 15, fontSize: 15 },
} as const;

/* Quieter, where it's beside what matters more, as in a gap's "On" cell on Steps' gaps. */
const quietSx = { fontWeight: 500, color: "text.secondary" } as const;

/* A doc a gap, tradeoff or decision is on, as a link to its page, with its icon, and with `withLevel`, a capability's stability. `quiet` sets it in the muted color, at a normal weight. */
export function SubjectLink({
  state,
  type,
  id,
  withLevel = false,
  quiet = false,
}: {
  state: DocqetState;
  type: string;
  id: string;
  withLevel?: boolean;
  quiet?: boolean;
}) {
  const doc = docOf(state, type, id);
  if (!doc)
    return (
      <Box component="span" sx={[subjectSx, quiet && quietSx]}>
        {id}
      </Box>
    );
  const icon = KIND_NAMES[type as keyof typeof KIND_NAMES]?.icon;
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1, minWidth: 0 }}>
      <Box component="a" href={docHref(type as DocKind, id)} sx={[subjectSx, quiet && quietSx, { "&:hover": { color: "primary.main" } }]}>
        {icon}
        {doc.name}
      </Box>
      {withLevel && type === "capability" ? <CapabilityStability level={(doc as Capability).stability} name={doc.name} focusable={false} /> : null}
    </Box>
  );
}

/* The docs a gap, tradeoff or decision is on, each as its type and ID, less `here`, the doc whose page it's shown on, which needn't be named. */
export const onShown = (state: DocqetState, on: string[], here?: Doc) => onOf({ on }).filter(({ type, id }) => !here || docOf(state, type, id) !== here);

/* The docs a gap, tradeoff or decision is on, less `here`, each a link, one after another. */
export function OnLinks({ state, on, here, quiet = false }: { state: DocqetState; on: string[]; here?: Doc; quiet?: boolean }) {
  return (
    <>
      {onShown(state, on, here).map(({ type, id }, i) => (
        <Fragment key={`${type}:${id}`}>
          {i ? ", " : null}
          <SubjectLink state={state} type={type} id={id} quiet={quiet} />
        </Fragment>
      ))}
    </>
  );
}
