import { useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import CircularProgress from "@mui/material/CircularProgress";
import Collapse from "@mui/material/Collapse";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { useDelayed } from "../ReadFallback";
import { useGuide } from "../../guide";
import type { GuideResource } from "../../services/docqet/guide";
import { guideHref, sectionHref, termHref } from "../../routes";

/*
 * The side nav while the reader is in the guide: back to the product, where
 * choosing what to write starts, then each of the guide's categories, which
 * folds open to its words, each a link to its page. A word that's part of
 * another in the same category, such as a maturity band, sits under it.
 * The category of the word showing is open, and opens when the reader goes
 * to a word in another. `onGo` runs when a link is chosen, to close the
 * drawer.
 * docqet:implements capability:look-up-a-docqet-word
 */
export function GuideNav({ term, onGo }: { term: string | null; onGo: () => void }) {
  const { guide, failed, retry } = useGuide();
  const waiting = useDelayed(!guide && !failed);
  const at = guide && term ? guide.categories.find((c) => c.ids.includes(term))?.id : undefined;
  const [open, setOpen] = useState<Set<string>>(() => new Set(at ? [at] : []));
  /* Going to a word in a closed category opens it. */
  const [seen, setSeen] = useState(at);
  if (seen !== at) {
    setSeen(at);
    if (at && !open.has(at)) setOpen(new Set(open).add(at));
  }
  const toggle = (id: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Box component="nav" aria-label="Guide" sx={{ display: "flex", flexDirection: "column", px: 1.25, py: 1.75 }}>
      <Box component="a" href={sectionHref("overview")} onClick={onGo} sx={[rowSx, { color: "text.secondary" }]}>
        <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
        Back to the product
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.25, mt: 2, mb: 1, fontSize: 15, fontWeight: 700 }}>
        <MenuBookOutlinedIcon sx={{ fontSize: 19, color: "primary.main" }} />
        Guide
      </Box>
      <Box component="a" href={guideHref()} onClick={onGo} aria-current={term === null ? "page" : undefined} sx={rowSx}>
        Where to start
      </Box>
      {guide ? (
        guide.categories.map((c) => (
          <Category key={c.id} g={guide} id={c.id} name={c.name} ids={c.ids} open={open.has(c.id)} onToggle={() => toggle(c.id)} at={term} onGo={onGo} />
        ))
      ) : failed ? (
        <Box sx={{ px: 1.25, mt: 2, fontSize: 13, color: "text.secondary" }}>
          Couldn&rsquo;t load the guide.{" "}
          <Box
            component="button"
            type="button"
            onClick={retry}
            sx={{ p: 0, border: 0, bgcolor: "transparent", color: "primary.main", font: "inherit", cursor: "pointer" }}
          >
            Try again
          </Box>
        </Box>
      ) : (
        <Box aria-busy="true" sx={{ display: "flex", justifyContent: "center", mt: 3, visibility: waiting ? "visible" : "hidden" }}>
          <CircularProgress size={20} aria-label="Loading the guide" />
        </Box>
      )}
    </Box>
  );
}

/* One of the guide's categories: its name, which folds it open or shut, then its words. */
function Category({
  g,
  id,
  name,
  ids,
  open,
  onToggle,
  at,
  onGo,
}: {
  g: GuideResource;
  id: string;
  name: string;
  ids: string[];
  open: boolean;
  onToggle: () => void;
  at: string | null;
  onGo: () => void;
}) {
  const list = `guide-category-${id}`;
  return (
    <Box component="section" aria-label={name} sx={{ mt: 0.5 }}>
      <ButtonBase onClick={onToggle} aria-expanded={open} aria-controls={list} sx={[rowSx, headingSx]}>
        <Box component="span" sx={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          {name}
        </Box>
        <ExpandMoreRoundedIcon sx={{ fontSize: 18, transition: "transform 150ms", transform: open ? "rotate(180deg)" : "none" }} />
      </ButtonBase>
      <Collapse in={open} id={list}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "1px", pt: 0.25 }}>
          {ids.map((tid) => {
            const t = g.terms[tid];
            if (!t) return null;
            const nested = t.within !== undefined && ids.includes(t.within);
            return (
              <Box
                key={tid}
                component="a"
                href={termHref(tid)}
                onClick={onGo}
                aria-current={at === tid ? "page" : undefined}
                sx={[rowSx, { pl: nested ? 4 : 2.5, fontWeight: 500 }]}
              >
                {t.name}
              </Box>
            );
          })}
        </Box>
      </Collapse>
    </Box>
  );
}

const rowSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 1,
  width: "100%",
  px: 1.25,
  py: "6px",
  fontSize: 13.5,
  fontWeight: 550,
  color: "text.secondary",
  textDecoration: "none",
  borderRadius: "7px",
  "&:hover": { color: "text.primary", bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 4%, transparent)` },
  "&[aria-current=page]": { color: "primary.main", bgcolor: "surface.accentSoft" },
  "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: -2 },
};

/*
 * A category's name, which folds it: in sentence case and the text's own
 * color, since the guide's names are long, and in small capitals they wrap
 * into a block that's hard to read.
 */
const headingSx: SystemStyleObject<Theme> = {
  fontSize: 13.5,
  fontWeight: 650,
  lineHeight: 1.35,
  color: "text.primary",
};
