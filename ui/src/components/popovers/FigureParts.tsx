import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import type { ReactNode } from "react";
import { docHref, sectionHref, termHref } from "../../routes";
import { visuallyHiddenSx, KindIcon } from "../indexParts";
import { ProductIcon, ProjectIcon } from "../shell/ProductPicker";
import { STEPS_TAB } from "../steps/Steps";
import { DetailsEyebrow, DetailsHead, usePopoverLinks } from "./DetailsPopover";

/*
 * The parts readiness's, maturity's and exposure's popovers share, so the
 * three read alike: what the figure is of, as a tag; the figure with its
 * band; how it adds up, as a bar and its key; what it's made of, in a
 * panel; its biggest step; and where how it's worked out is explained.
 */

/* What a figure can be of: a product, a project, or a doc made of capabilities, or one capability. */
export type FigureKind = "product" | "project" | "area" | "feature" | "capability" | "persona" | "problem" | "initiative";

/* What a figure is of: its kind, for its icon, its name, and, for a doc, its ID, for where its steps are. */
export type FigureOf = { kind: FigureKind; name: string; id?: string };

const KIND_NAMES: Record<FigureKind, string> = {
  product: "Product",
  project: "Project",
  area: "Area",
  feature: "Feature",
  capability: "Capability",
  persona: "Persona",
  problem: "Problem",
  initiative: "Initiative",
};

/* Where what it's of lists its steps: the overview's for the product, a doc's Steps tab, or nowhere for what has no list of them. */
export function stepsHrefOf(of: FigureOf): string | null {
  if (of.kind === "product") return `${sectionHref("overview")}#steps`;
  if (of.id && (["area", "feature", "capability", "persona", "problem", "initiative"] as FigureKind[]).includes(of.kind))
    return docHref(of.kind as "area", of.id, STEPS_TAB);
  return null;
}

function OfIcon({ kind }: { kind: FigureKind }) {
  if (kind === "product") return <ProductIcon size={14} />;
  if (kind === "project") return <ProjectIcon size={14} />;
  return <KindIcon kind={kind} size={14} />;
}

/* What it's of, as a tag: its kind's icon, in its color, and its name, cut short when long. */
const tagSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  minWidth: 0,
  maxWidth: "62%",
  pl: "6px",
  pr: "8px",
  py: "2px",
  borderRadius: 999,
  fontSize: "0.96em",
  fontWeight: 600,
  lineHeight: 1.4,
  color: "text.primary",
  bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 6%, transparent)`,
  border: 1,
  borderColor: "divider",
};

/* A popover's first line: the concept, as its eyebrow, and what it's of, as a tag. */
export function FigureTop({ concept, of }: { concept: string; of: FigureOf }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.25 }}>
      <DetailsEyebrow>{concept}</DetailsEyebrow>
      <Box component="span" sx={tagSx}>
        <OfIcon kind={of.kind} />
        <Box component="span" sx={visuallyHiddenSx}>
          {KIND_NAMES[of.kind]}:{" "}
        </Box>
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {of.name}
        </Box>
      </Box>
    </Box>
  );
}

type Tone = string | ((theme: Theme) => string);

/* The figure: its glyph, the number and its band in `tone`, and under them which capabilities it's from. */
export function FigureHero({ glyph, figure, band, tone, note }: { glyph: ReactNode; figure: string; band: string; tone: Tone; note: ReactNode }) {
  return (
    <Box sx={{ mt: 1.25, display: "flex", alignItems: "center", gap: 1.5 }}>
      {glyph}
      <Box sx={{ minWidth: 0 }}>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1, color: tone }}>
          <Box component="span" sx={{ fontSize: "1.7em", fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>
            {figure}
          </Box>
          <Box component="span" sx={{ fontSize: "1.1em", fontWeight: 700 }}>
            {band}
          </Box>
        </Box>
        <Box sx={{ color: "text.secondary" }}>{note}</Box>
      </Box>
    </Box>
  );
}

/* What the band means, then what the concept is, quieter. */
export function FigureMeaning({ says, means }: { says: ReactNode; means: ReactNode }) {
  return (
    <>
      <Box sx={{ mt: 1.25 }}>{says}</Box>
      <Box sx={{ mt: 1, color: "text.secondary" }}>{means}</Box>
    </>
  );
}

/* The track a bar's parts sit on, which is also what's short of GA: not lost, just not claimed yet, so it's left empty. */
const trackTone = (t: Theme) => `color-mix(in srgb, ${t.vars.palette.text.primary} 10%, transparent)`;

/*
 * What takes away from a figure is hatched in its own color, on the bar and
 * in the key: outcomes unmet leaning one way, what's at stake the other, so
 * the two read apart even where their colors are both grey.
 */
const hatch = (angle: number) => (tone: (t: Theme) => string) => (t: Theme) => `repeating-linear-gradient(${angle}deg, ${tone(t)} 0 2px, transparent 2px 4px)`;
export const hatchedUnmet = hatch(135);
export const hatchedAtStake = hatch(45);

/* One part of what a figure is missing from 100%: its name, its points and its fill, on the bar and in the key, or null for none, as short of GA has. */
export type MissingPart = { id: string; name: string; points: number; fill: ((t: Theme) => string) | null };

/*
 * Whole numbers that add up to `total`, as near each value as can be: each
 * rounded down, then the largest remainders rounded up, so a key's parts
 * always add up to what's missing. A key works in tenths of a percent, while
 * the figure is whole, so the largest takes whatever that leaves over or short.
 */
export function roundToTotal(values: number[], total: number): number[] {
  const floors = values.map((v) => Math.floor(Math.max(v, 0)));
  let left = total - floors.reduce((a, b) => a + b, 0);
  const order = values.map((v, i) => ({ i, r: Math.max(v, 0) - floors[i] })).sort((a, b) => b.r - a.r);
  for (const { i } of order) {
    if (left <= 0) break;
    if (values[i] <= 0) continue;
    floors[i]++;
    left--;
  }
  const largest = values.indexOf(Math.max(...values));
  if (values[largest] > 0) floors[largest] = Math.max(floors[largest] + left, 0);
  return floors;
}

/*
 * A part as what it takes off, from its rounded tenths of a percent: whole
 * where it is, "−82%", to a tenth where it isn't, "−0.3%", and "<0.1%"
 * for a part too small to show, so no part the bar draws reads as nothing.
 */
function offText(tenths: number, points: number): string {
  if (points <= 0) return "0%";
  if (tenths === 0) return "<0.1%";
  const percent = (tenths / 10).toFixed(1).replace(/\.0$/, "");
  return `−${percent}%`;
}

/* A part's swatch in the key: its fill, or with none, the track's own grey, as it shows on the bar; never outlined, which is a draft's or an unrated decision's. */
const swatchSx = (fill: ((t: Theme) => string) | null): SystemStyleObject<Theme> => ({
  flex: "none",
  boxSizing: "border-box",
  width: 10,
  height: 10,
  borderRadius: "2px",
  background: fill ?? trackTone,
});

/*
 * How a figure adds up from 100%: a bar of the figure, `kept`, then each
 * part it's missing, with `bracket` over what's kept and the first parts
 * that make up something named, such as maturity; then the key, the parts
 * largest first, the largest in bold, each as a percentage off, to a tenth
 * where it isn't whole and rounded so they add up, and the figure last.
 */
export function AddsUp({
  kept,
  parts,
  bracket,
}: {
  kept: { name: string; percent: number; fill: (t: Theme) => string };
  parts: MissingPart[];
  bracket?: { label: string; percent: number };
}) {
  const tenths = roundToTotal(
    parts.map((p) => p.points * 10),
    (100 - kept.percent) * 10,
  );
  const shown = tenths.map((t, i) => offText(t, parts[i].points));
  const rows = parts.map((p, i) => ({ ...p, shown: shown[i] })).sort((a, b) => b.points - a.points);
  const largest = rows[0]?.points ? rows[0].id : null;
  return (
    <>
      <DetailsHead>How it adds up</DetailsHead>
      <Box sx={{ mt: 0.5, display: "flex", flexDirection: "column", gap: 0.5 }}>
        {bracket ? (
          <Box
            sx={{
              width: `${Math.min(Math.max(bracket.percent, 0), 100)}%`,
              minWidth: "fit-content",
              pb: "2px",
              borderBottom: 1,
              borderColor: "text.disabled",
              textAlign: "center",
              fontSize: "0.84em",
              color: "text.secondary",
              whiteSpace: "nowrap",
            }}
          >
            {bracket.label}
          </Box>
        ) : null}
        {/* Every part has its own segment, however small, so the whole way to 100% shows. */}
        <Box aria-hidden sx={{ display: "flex", gap: "2px", height: 10, borderRadius: "3px", overflow: "hidden", bgcolor: trackTone }}>
          {[{ id: "kept", points: kept.percent, fill: kept.fill }, ...parts]
            .filter((p) => p.points > 0)
            .map((p) => (
              <Box key={p.id} sx={{ minWidth: 4, background: p.fill ?? "transparent" }} style={{ flex: `${p.points} 1 0` }} />
            ))}
        </Box>
      </Box>
      <Box
        component="dl"
        sx={{
          m: 0,
          mt: 1,
          display: "grid",
          gridTemplateColumns: "10px 1fr auto",
          columnGap: 1,
          rowGap: 0.25,
          alignItems: "center",
          fontVariantNumeric: "tabular-nums",
          "& dt, & dd": { m: 0 },
          "& dd": { textAlign: "right" },
        }}
      >
        {rows.map((p) => (
          <Box key={p.id} sx={{ display: "contents", fontWeight: p.id === largest ? 700 : 400 }}>
            <Box aria-hidden sx={swatchSx(p.fill)} />
            <dt>{p.name}</dt>
            <dd>{p.shown}</dd>
          </Box>
        ))}
        <Box sx={{ display: "contents", fontWeight: 700, "& > *": { pt: 0.5, mt: 0.25, borderTop: 1, borderColor: "divider" } }}>
          <Box aria-hidden sx={[swatchSx(kept.fill), { boxSizing: "content-box", backgroundClip: "content-box" }]} />
          <dt>{kept.name}</dt>
          <dd>{kept.percent}%</dd>
        </Box>
      </Box>
    </>
  );
}

/*
 * What a figure is made of, in a soft panel apart from how it adds up, a row
 * for each kind of thing it counts. Each row hides itself with nothing to
 * count, so with none of them left the heading and panel hide too.
 */
export function MadeOf({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ "&:has(> [data-made-of]:empty)": { display: "none" } }}>
      <DetailsHead>What it&rsquo;s made of</DetailsHead>
      <Box
        data-made-of
        sx={{
          mt: 0.5,
          display: "flex",
          flexDirection: "column",
          gap: 1.25,
          px: 1.5,
          py: 1.25,
          borderRadius: "8px",
          border: 1,
          borderColor: "divider",
          bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 4%, transparent)`,
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

/*
 * One kind of thing a figure counts: its icon, its name and how many on one
 * line, and under it, the whole panel wide, its spread or what it names.
 * `tone` colors the count, as a risk's verdict does.
 */
export function MadeOfRow({ icon, name, count, tone, children }: { icon: ReactNode; name: string; count: ReactNode; tone?: Tone; children?: ReactNode }) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, minWidth: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
        {icon}
        <span>{name}</span>
        <Box component="span" sx={{ ml: "auto", fontVariantNumeric: "tabular-nums", fontWeight: tone ? 650 : 400, color: tone }}>
          {count}
        </Box>
      </Box>
      {/* A spread brings its own top margin, for where it stands alone. */}
      {children ? <Box sx={{ minWidth: 0, "& > *": { mt: 0 } }}>{children}</Box> : null}
    </Box>
  );
}

/* The next step, the one that would lift a figure most, as a heading, "Next step", with how many steps there are, linking to where they're listed. */
export function LiftHead({ count, href }: { count: number; href: string | null }) {
  const links = usePopoverLinks();
  return (
    <Box sx={{ mt: 1, display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1 }}>
      <DetailsHead>Next step</DetailsHead>
      {count > 1 && href && links ? (
        <Box component="a" href={href} sx={{ fontSize: "0.92em", color: "primary.main", textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>
          All {count} steps →
        </Box>
      ) : null}
    </Box>
  );
}

/* Where how a figure is worked out is explained: its tab of the guide, as a link, or named where nothing in the popover can be clicked. */
export function WorkingsLink({ concept }: { concept: "readiness" | "maturity" | "exposure" }) {
  const links = usePopoverLinks();
  const sx: SystemStyleObject<Theme> = { display: "block", mt: 1.5, pt: 1, borderTop: 1, borderColor: "divider" };
  if (!links)
    return (
      <Box component="span" sx={[sx, { color: "text.secondary" }]}>
        How it&rsquo;s worked out is in the guide.
      </Box>
    );
  return (
    <Box component="a" href={termHref(concept)} sx={[sx, { color: "primary.main", textDecoration: "none", "&:hover": { textDecoration: "underline" } }]}>
      How it&rsquo;s worked out{" "}
      <Box component="span" sx={{ color: "text.disabled" }}>
        · Guide
      </Box>{" "}
      →
    </Box>
  );
}
