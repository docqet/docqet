// docqet:implements capability:relate-feedback-to-docs
import { useMemo } from "react";
import Autocomplete from "@mui/material/Autocomplete";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import { KindIcon, ellipsisSx } from "../indexParts";
import { nameOf } from "../peek/PeekBody";
import { PEEK_KINDS, docsOf } from "../peek/summary";
import { DOC_KINDS, isBuiltIn, peekRef, type PeekAt } from "../../routes";
import type { DocqetState } from "../../state";

/* Finds a doc by name, of any kind that's showing, to say what feedback is about. `tied` are left out. */
export function TieToDoc({
  state,
  tied = [],
  autoFocus = false,
  onPick,
}: {
  state: DocqetState;
  tied?: string[];
  autoFocus?: boolean;
  onPick: (ref: string) => void;
}) {
  const options = useMemo(
    () =>
      DOC_KINDS.filter((k) => !isBuiltIn(k)).flatMap((kind) =>
        docsOf(state, kind).map((d): PeekAt & { name: string } => ({ kind, id: d.id, name: nameOf(state, { kind, id: d.id }) })),
      ),
    [state],
  );
  return (
    <Autocomplete
      size="small"
      value={null}
      blurOnSelect
      clearOnBlur
      options={options.filter((o) => !tied.includes(peekRef(o)))}
      groupBy={(o) => PEEK_KINDS[o.kind].one}
      getOptionLabel={(o) => o.name}
      getOptionKey={peekRef}
      noOptionsText="No doc has that name"
      onChange={(_e, o) => o && onPick(peekRef(o))}
      renderOption={({ key, ...props }, o) => (
        <Box component="li" key={key} {...props} sx={{ display: "flex", gap: 1, minWidth: 0, fontSize: 13.5 }}>
          <KindIcon kind={o.kind} />
          <Box component="span" sx={ellipsisSx}>
            {o.name}
          </Box>
        </Box>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          autoFocus={autoFocus}
          placeholder="Tie to a doc"
          slotProps={{ ...params.slotProps, htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Tie to a doc" } }}
        />
      )}
    />
  );
}
