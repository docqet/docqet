// docqet:implements capability:view-problems-at-a-glance
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { MATURITY_BANDS, MATURITY_LEVELS } from "../../../components/maturity/maturity";
import { levelColor } from "../../../components/stability/stability";
import { NAMES } from "../../../components/names";
import { WhyPart } from "../../../components/doc/Standing";
import { docHref } from "../../../routes";
import { type Feature, type Readiness } from "../../../state";

/*
 * Why an area is as mature as it is. Its maturity weighs its features, not
 * its capabilities: each feature counts as a capability in its band would,
 * however many capabilities it has, so it's listed by feature, lowest first,
 * since those hold it down, with what each weighs. Features with no
 * maturity don't count, and are named after. Its readiness is worked out
 * from its capabilities themselves, so the maturity in it can differ from
 * the area's own: the last line says so, and gives that figure, so the two
 * don't read as contradicting each other.
 */
export function AreaMaturityWhy({ features, readiness }: { features: Feature[]; readiness: Readiness }) {
  const started = readiness.started;
  const counted = features.filter((f) => f.maturity !== null && f.band !== null).sort((a, b) => (a.maturity ?? 0) - (b.maturity ?? 0));
  const uncounted = features.filter((f) => f.maturity === null || f.band === null);
  return (
    <WhyPart part="maturity" term="maturity" label="Maturity">
      <p>
        An area&rsquo;s maturity weighs its features, not its capabilities: each counts as a capability in its band would, however many capabilities it has, so
        an Established feature counts most.
        {uncounted.length === 1 ? " One feature has no maturity yet, so it doesn't count." : ""}
        {uncounted.length > 1 ? ` ${uncounted.length} features have no maturity yet, so they don't count.` : ""}
      </p>
      {counted.length ? (
        <Box component="ul" sx={rowsSx}>
          {counted.map((f) => (
            <li key={f.id}>
              <Box component="a" href={docHref("feature", f.id)} sx={nameSx}>
                {NAMES.feature.icon}
                <span>{f.name}</span>
              </Box>
              <Box component="span" sx={[{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }, levelColor(f.band!)]}>
                {f.maturity}% {MATURITY_BANDS[f.band!]}
              </Box>
              <Box component="span" sx={{ color: "text.secondary", fontSize: 12.5 }}>
                weighs {MATURITY_LEVELS[f.band!].weight}
              </Box>
            </li>
          ))}
        </Box>
      ) : null}
      {uncounted.length ? (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: "2px 12px", fontSize: 13 }}>
          <Box component="span" sx={{ color: "text.disabled" }}>
            No maturity yet:
          </Box>
          {uncounted.map((f) => (
            <a key={f.id} href={docHref("feature", f.id)}>
              {f.name}
            </a>
          ))}
        </Box>
      ) : null}
      {readiness.percent !== null ? (
        <p>
          Readiness doesn&rsquo;t go by feature: it weighs its {started === 1 ? "one started capability" : `${started} started capabilities`} by their levels,
          as a feature&rsquo;s maturity does, so the maturity in it is theirs, {Math.round(readiness.maturity ?? 0)}%.
        </p>
      ) : null}
    </WhyPart>
  );
}

/* A feature apiece: its name, its maturity and band, in the band's color, and what it weighs. */
const rowsSx: SystemStyleObject<Theme> = {
  display: "flex",
  flexDirection: "column",
  "& > li": {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto auto",
    alignItems: "center",
    columnGap: 1.5,
    py: 1,
    fontSize: 13.5,
    borderBottom: 1,
    borderColor: "divider",
  },
  "& > li:last-of-type": { borderBottom: 0 },
};

const nameSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.75,
  minWidth: 0,
  fontWeight: 600,
  color: "inherit !important",
  "& svg": { fontSize: "15px !important", flex: "none" },
  "& > span": { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  "&:hover": { color: "primary.main !important" },
};
