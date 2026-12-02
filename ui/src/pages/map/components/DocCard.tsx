import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Tooltip from "@mui/material/Tooltip";
import { Grip } from "../../../components/Grip";
import { KindIcon } from "../../../components/indexParts";
import type { DocKind } from "../../../routes";

/*
 * A doc on the map that has no card of its own, such as a problem or a rule:
 * its grip, its kind's mark and its name, on up to two lines, as small as a
 * persona's card. Clicking it opens it in the side panel.
 */
export function DocCard({ kind, name }: { kind: DocKind; name: string }) {
  return (
    <Card
      component="article"
      aria-label={name}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        py: 1.25,
        pl: 1.25,
        pr: 2,
        width: "100%",
        boxSizing: "border-box",
        "&:hover .grip": { color: "text.secondary" },
      }}
    >
      <Grip />
      <KindIcon kind={kind} size={18} />
      <Tooltip title={name}>
        <Box
          component="h3"
          sx={{
            flex: 1,
            minWidth: 0,
            m: 0,
            typography: "subtitle2",
            fontWeight: 650,
            lineHeight: 1.35,
            display: "-webkit-box",
            WebkitBoxOrient: "vertical",
            WebkitLineClamp: 2,
            overflow: "hidden",
          }}
        >
          {name}
        </Box>
      </Tooltip>
    </Card>
  );
}
