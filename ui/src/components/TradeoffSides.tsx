// docqet:implements capability:view-tradeoffs capability:peek-at-a-related-doc
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { InlineMarkdown } from "./markdown/Markdown";
import type { Tradeoff } from "../state";

/*
 * A tradeoff's two sides, its benefit and its drawback, each in a card under
 * its label in its color. On its page they sit side by side. In a peek,
 * which is narrow, `stacked` puts the benefit over the drawback, smaller.
 */
export function TradeoffSides({ tradeoff: t, stacked }: { tradeoff: Tradeoff; stacked?: boolean }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: stacked ? "minmax(0, 1fr)" : { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
        gap: stacked ? 1 : 1.5,
      }}
    >
      <Side label="Benefit" color="success.main" stacked={stacked}>
        {t.benefit?.trim() ? (
          <InlineMarkdown text={t.benefit} />
        ) : (
          <Box component="span" sx={{ color: "text.disabled" }}>
            No benefit written down, so there&rsquo;s nothing to weigh the drawback against.
          </Box>
        )}
      </Side>
      <Side label="Drawback" color="warning.main" stacked={stacked}>
        <InlineMarkdown text={t.drawback} />
      </Side>
    </Box>
  );
}

/* One side of the choice, in a card: its label in its color, then what it says. */
function Side({ label, color, stacked, children }: { label: string; color: string; stacked?: boolean; children: ReactNode }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: stacked ? 0.5 : 0.75,
        px: stacked ? 1.75 : 2.25,
        py: stacked ? 1.25 : 1.75,
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderTop: 3,
        borderTopColor: color,
        borderRadius: "10px",
      }}
    >
      <Box component="h3" sx={{ m: 0, fontSize: 11, fontWeight: 650, letterSpacing: "0.06em", textTransform: "uppercase", color }}>
        {label}
      </Box>
      <Box sx={{ fontSize: stacked ? 13 : 14.5, lineHeight: stacked ? 1.5 : 1.55 }}>{children}</Box>
    </Box>
  );
}
