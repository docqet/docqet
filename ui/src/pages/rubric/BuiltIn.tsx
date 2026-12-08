import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import StraightenRoundedIcon from "@mui/icons-material/StraightenRounded";

/*
 * What a quality's or expected outcome's page says in place of where it's
 * declared: it's built into Docqet, the same for every project, so nobody
 * declares it. `children` says what it is within the rubric, and `href`
 * is its place there.
 */
export function BuiltInNote({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Box
      component="aside"
      sx={{
        display: "flex",
        gap: 1.25,
        maxWidth: 760,
        px: 1.75,
        py: 1.25,
        fontSize: 13,
        lineHeight: 1.55,
        color: "text.secondary",
        bgcolor: "surface.accentSoft",
        borderLeft: 2,
        borderColor: "primary.main",
        borderRadius: "0 8px 8px 0",
        "& strong": { color: "text.primary" },
      }}
    >
      <StraightenRoundedIcon sx={{ fontSize: 17, mt: "1px", color: "primary.main" }} />
      <span>
        <strong>Built into Docqet: the stability rubric.</strong> It&rsquo;s the same for every project, so nobody declares it. {children}{" "}
        <a href={href}>See it in the rubric</a>
      </span>
    </Box>
  );
}
