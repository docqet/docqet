import type { ReactNode } from "react";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { KindIcon, KindPills } from "../../components/rubric/KindPill";
import { Section } from "../../components/shell/layout";
import { STABILITY } from "../../components/stability/stability";
import { param, withParam } from "../../routes";
import type { ExpectedOutcome, Rubric, RubricExample } from "../../state";

/*
 * How meeting an outcome might look, and what may be overengineering at its
 * level, on its page: each a list in a card, a row per example, its mark in
 * the list's tone (an idea in the accent, overengineering as a warning),
 * then its words, with the kinds of software it may suit quietly under
 * them. Over both, the kinds the examples name, to narrow them to one, as
 * `?kind=cli`: an example that names none may suit any, so it stays.
 */
export function OutcomeExamples({ outcome, rubric }: { outcome: ExpectedOutcome; rubric: Rubric }) {
  const all = [...outcome.implementation, ...outcome.overengineering];
  const named = rubric.kinds.filter((k) => all.some((e) => e.kinds.includes(k.id)));
  const asked = param("kind");
  const kind = named.some((k) => k.id === asked) ? asked : null;
  const fits = (e: RubricExample) => !kind || !e.kinds.length || e.kinds.includes(kind);
  const kindName = (id: string) => rubric.kinds.find((k) => k.id === id)?.name ?? id;
  const none = kind ? `None for ${kindName(kind)}.` : "";
  if (!all.length) return null;
  return (
    <Box sx={{ maxWidth: 820 }}>
      {named.length ? (
        <Box component="nav" aria-label="Kind of software" sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px", mb: 2.5 }}>
          <Box component="span" sx={{ mr: 0.5, fontSize: 12.5, color: "text.secondary" }}>
            For
          </Box>
          <Choice href={withParam("kind", null)} current={!kind} count={all.length}>
            Any software
          </Choice>
          {named.map((k) => (
            <Choice
              icon={<KindIcon id={k.id} />}
              key={k.id}
              href={withParam("kind", k.id)}
              current={kind === k.id}
              count={all.filter((e) => !e.kinds.length || e.kinds.includes(k.id)).length}
            >
              {k.name}
            </Choice>
          ))}
        </Box>
      ) : null}
      {outcome.implementation.length ? (
        <Section
          title="How it might look"
          count={outcome.implementation.filter(fits).length}
          note="Ways it might be met, to help judge how, or whether to at all. None is required, and other ways may fit better."
        >
          <ExampleRows list={outcome.implementation.filter(fits)} kindName={kindName} tone="idea" none={none} />
        </Section>
      ) : null}
      {outcome.overengineering.length ? (
        <Section
          title="Overengineering"
          count={outcome.overengineering.filter(fits).length}
          note={`Work that may be more than ${STABILITY[outcome.level].name} needs here. It may be in scope at a later level, or never needed at all.`}
        >
          <ExampleRows list={outcome.overengineering.filter(fits)} kindName={kindName} tone="warning" none={none} />
        </Section>
      ) : null}
    </Box>
  );
}

/* A kind to narrow the examples to, as a link that keeps it in the address, with how many examples suit it; the chosen one ringed in the accent. */
function Choice({ href, current, count, icon, children }: { href: string; current: boolean; count: number; icon?: ReactNode; children: ReactNode }) {
  return (
    <Box component="a" href={href} aria-current={current ? "true" : undefined} sx={choiceSx}>
      {icon}
      {children}
      <Box component="span" sx={{ fontSize: 11, color: "text.disabled", fontVariantNumeric: "tabular-nums" }}>
        {count}
      </Box>
    </Box>
  );
}

const choiceSx: SystemStyleObject<Theme> = {
  display: "inline-flex",
  alignItems: "center",
  gap: 0.75,
  px: 1.25,
  py: "3px",
  fontSize: 12.5,
  fontWeight: 550,
  color: "text.secondary",
  textDecoration: "none",
  border: 1,
  borderColor: "divider",
  borderRadius: 999,
  "& svg": { fontSize: 14 },
  "&:hover": { color: "text.primary", borderColor: "surface.borderStrong" },
  "&[aria-current=true]": { color: "primary.main", borderColor: "primary.main", bgcolor: "surface.accentSoft" },
  "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: "2px" },
};

/* The examples, a row each in one card, or what to say when the kind chosen leaves none. */
function ExampleRows({ list, kindName, tone, none }: { list: RubricExample[]; kindName: (id: string) => string; tone: "idea" | "warning"; none: string }) {
  if (!list.length) return <Box sx={{ fontSize: 13, color: "text.secondary" }}>{none}</Box>;
  const Icon = tone === "idea" ? LightbulbOutlinedIcon : WarningAmberRoundedIcon;
  return (
    <Box
      component="ul"
      sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider", borderRadius: "10px", "& > li + li": { borderTop: 1, borderColor: "divider" } }}
    >
      {list.map((e) => (
        <Box component="li" key={e.text} sx={{ display: "grid", gridTemplateColumns: "18px minmax(0, 1fr)", gap: 1.25, px: 1.75, py: 1.25 }}>
          <Icon aria-hidden sx={{ fontSize: 17, mt: "2px", color: tone === "idea" ? "primary.main" : "warning.main" }} />
          <div>
            <Box sx={{ fontSize: 14, lineHeight: 1.55 }}>{e.text}</Box>
            {e.kinds.length ? (
              <Box sx={{ mt: 0.75 }}>
                <KindPills kinds={e.kinds} kindName={kindName} />
              </Box>
            ) : null}
          </div>
        </Box>
      ))}
    </Box>
  );
}
