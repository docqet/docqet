import { cloneElement, useState, type MouseEvent, type ReactElement, type ReactNode } from "react";
import BalanceRoundedIcon from "@mui/icons-material/BalanceRounded";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import StraightenRoundedIcon from "@mui/icons-material/StraightenRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import Box from "@mui/material/Box";
import Drawer from "@mui/material/Drawer";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme, type Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import { barIconSx } from "./barIcon";
import { ConceptIcon } from "../Concepts";
import { ColorSchemeToggle } from "./ColorSchemeToggle";
import Logo from "./Logo";
import { PersonaIcon } from "../Personas";
import { EntryIcon, ProblemIcon } from "../names";
import ProductPicker, { type ProductChoice } from "./ProductPicker";
import { GuideNav } from "./GuideNav";
import { InitiativeIcon, ScopeButton, ScopeDrawer, ScopeNotice, type ScopePart } from "./Scope";
import { inProjects, scopeRelation, type Scope, type ScopeChoices } from "../../scope";
import { docHref, followLink, navigate, sectionHref, type Route, type Section } from "../../routes";
import Search, { type Selection } from "./Search";
import Version from "./Version";
import FloatingPeek from "../peek/FloatingPeek";
import { projectsChosen, sectionIn, type DocqetState, type Product } from "../../state";
import { GapIcon } from "../left/LeftMark";
import { Term } from "../term/Term";
import type { TermRef } from "../../guide";
import { useFeedback } from "../feedback/data";
import { useUpdates } from "../updates/data";

/*
 * Every view's frame: a bar across the top that says where the reader is and
 * lets them find anything (the product, search, the guide) and shows the
 * scope, with how many things are in it, so it's never out of sight that
 * every page follows it, opening the panel it's changed in from the right
 * edge; a nav down the side for which question they're asking; and the view
 * itself filling the rest. The view scrolls on its own, so the bar and the
 * nav stay put. Below md the nav folds into a drawer, opened from a button at
 * the start of the bar, and on a phone the bar wraps, putting the product on
 * a line of its own. Clicks on in-app links anywhere inside
 * move without reloading, and on a doc's page or the overview, a link to a
 * doc peeks at it over the page (see FloatingPeek). The side nav always moves.
 * Which docqet is serving sits at the foot of the nav.
 */
export default function Shell({
  state,
  product,
  products,
  scope,
  choices,
  route,
  onProduct,
  onProjects,
  children,
}: {
  state: DocqetState;
  product: Product;
  products: ProductChoice[];
  scope: Scope;
  /* Every area, feature, persona and initiative of the product, to choose a scope from. */
  choices: ScopeChoices;
  route: Route;
  onProduct: (id: string) => void;
  onProjects: (ids: string[]) => void;
  children: ReactNode;
}) {
  const wide = useMediaQuery(useTheme().breakpoints.up("md"), { noSsr: true });
  const [drawer, setDrawer] = useState(false);
  /* The scope's panel, open at one of its parts, or closed. */
  const [scoping, setScoping] = useState<{ focus: ScopePart | null } | null>(null);
  const scopeProps = { scope, choices, product, showing: projectsChosen(state), onProjects };
  const select = (s: Selection) => {
    if ("pick" in s) navigate(docHref(s.pick.kind, s.pick.id));
    else if ("rule" in s) navigate(docHref("rule", s.rule));
    else if ("href" in s) navigate(s.href);
    else onProjects([s.project]);
  };
  /* In the guide, the side nav is the guide's own, with a way back. */
  const nav =
    route.kind === "section" && route.section === "guide" ? (
      <GuideNav term={route.term ?? null} onGo={() => setDrawer(false)} />
    ) : (
      <SideNav state={state} choices={choices} at={sectionIn(state, route)} onGo={() => setDrawer(false)} />
    );
  return (
    <Box
      onClick={followLink}
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "220px minmax(0, 1fr)" },
        gridTemplateRows: "auto auto minmax(0, 1fr)",
        gridTemplateAreas: { xs: '"top" "scope" "main"', md: '"top top" "side scope" "side main"' },
        height: "100%",
      }}
    >
      <Box
        component="header"
        sx={{
          gridArea: "top",
          display: "flex",
          flexWrap: { xs: "wrap", sm: "nowrap" },
          alignItems: "center",
          columnGap: 1.5,
          rowGap: 0.5,
          minHeight: 56,
          px: { xs: 1.5, sm: 2 },
          py: { xs: 1, sm: 0 },
          bgcolor: "background.paper",
          borderBottom: 1,
          borderColor: "divider",
          zIndex: 10,
        }}
      >
        {wide ? null : (
          <IconButton aria-label="Sections" aria-expanded={drawer} onClick={() => setDrawer(true)} sx={[barIconSx, { ml: -0.5 }]}>
            <MenuRoundedIcon sx={{ fontSize: 22 }} />
          </IconButton>
        )}
        <Box component="a" href={sectionHref("overview")} aria-label="Overview" sx={{ display: "inline-flex", color: "inherit", textDecoration: "none" }}>
          <Logo wordmark={{ xs: "inline", sm: "none", md: "inline" }} />
        </Box>
        <Box component="span" aria-hidden sx={{ display: { xs: "none", sm: "block" }, width: "1px", height: 22, bgcolor: "divider" }} />
        <Box sx={{ order: { xs: 1, sm: 0 }, flexBasis: { xs: "100%", sm: "auto" }, display: "flex", alignItems: "center", gap: 2, minWidth: 0 }}>
          <ProductPicker product={product} products={products} onProduct={onProduct} />
        </Box>
        <Box sx={{ flex: 1, display: "flex", justifyContent: { xs: "flex-end", sm: "center" }, minWidth: 0 }}>
          <Search state={state} all={product.projects} onSelect={select} />
        </Box>
        <ScopeButton {...scopeProps} relation={scopeRelation(route)} onOpen={(focus) => setScoping({ focus })} />
        <Tooltip title="Guide: what Docqet's words mean, and what to write">
          <Box
            component="a"
            href={sectionHref("guide")}
            aria-label="Guide"
            aria-current={route.kind === "section" && route.section === "guide" ? "page" : undefined}
            sx={barIconSx}
          >
            <HelpOutlineRoundedIcon sx={{ fontSize: 20 }} />
          </Box>
        </Tooltip>
        <ColorSchemeToggle />
      </Box>
      {wide ? (
        <Box
          sx={{
            gridArea: "side",
            display: "flex",
            flexDirection: "column",
            minHeight: 0,
            overflowY: "auto",
            bgcolor: "background.paper",
            borderRight: 1,
            borderColor: "divider",
          }}
        >
          {nav}
          <Version />
        </Box>
      ) : (
        <Drawer
          open={drawer}
          onClose={() => setDrawer(false)}
          slotProps={{ paper: { sx: { width: 260, display: "flex", flexDirection: "column", bgcolor: "background.paper", backgroundImage: "none" } } }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minHeight: 56, px: 2, borderBottom: 1, borderColor: "divider" }}>
            <Logo />
          </Box>
          {nav}
          <Version />
        </Drawer>
      )}
      <Box sx={{ gridArea: "scope", minWidth: 0 }}>
        <ScopeNotice {...scopeProps} relation={scopeRelation(route)} onOpen={(focus) => setScoping({ focus })} />
      </Box>
      <Box
        component="main"
        sx={{
          gridArea: "main",
          position: "relative",
          minHeight: 0,
          overflow: "hidden",
        }}
      >
        {children}
        <FloatingPeek state={state} route={route} />
      </Box>
      <ScopeDrawer {...scopeProps} open={scoping !== null} focus={scoping?.focus ?? null} onClose={() => setScoping(null)} />
    </Box>
  );
}

type NavItem = { section: Section; label: string; icon: ReactNode; question: string };
/* Which question a heading answers, such as "why", and the word that says what that means. */
type NavTagged = { tag: string; term: TermRef };
/* Links of one kind of thing within a part, set in under their own heading, such as Language. */
type NavSet = { label: string; items: NavItem[] };
/* A run of links, under a sub-heading if it has one, such as "Product · what", then any sets of them. */
type NavPart = { label?: string; tag?: NavTagged; items: NavItem[]; sets?: NavSet[] };
/*
 * A group of the side nav: its heading, if any, with the question it answers,
 * such as "Problem · why", or, for one that answers none, the word its heading
 * opens, such as Risks, and its parts.
 */
type NavGroup = { label?: string; tag?: NavTagged; term?: TermRef; parts: NavPart[] };

/*
 * Which question the reader is asking: a link per section, with no counts,
 * so it reads as places rather than a dashboard. The overview, the map, steps and findings span everything,
 * so they're at the top, under no heading, as are feedback and updates, where the server has them on. Then the problem, why the
 * software exists, then the solution, in two parts: the product, what it
 * does seen from outside, and the technical side, how it's built seen from
 * inside. Each side has its own Rules: what the software must always do,
 * and what must always be true of how it's built. The product's end with
 * its language: its concepts, and the entries that are examples of them,
 * where there are any. Reading down goes from why to what to how, and each heading says
 * which, its "why", "what" or "how" opening what that space holds and how
 * it links to the others. Last come the risks: gaps, decisions and
 * tradeoffs, which can be on docs anywhere, product or technical, so they're
 * under neither side, and the stability rubric they're measured against.
 * Their heading answers no one question, so the word itself opens what they
 * are. Each page shows every kind, filtered by it.
 * `at` says which link is lit. `onGo` runs when one is chosen, to close the
 * drawer.
 */
function SideNav({ state, choices, at, onGo }: { state: DocqetState; choices: ScopeChoices; at: Section; onGo: () => void }) {
  const { on: feedback } = useFeedback();
  const { on: updates } = useUpdates();
  const projects = projectsChosen(state).map((p) => p.id);
  const groups: NavGroup[] = [
    {
      parts: [
        {
          items: [
            { section: "overview", label: "Overview", icon: <InsightsOutlinedIcon />, question: "How is it doing?" },
            { section: "map", label: "Map", icon: <HubOutlinedIcon />, question: "How does it all fit together?" },
            {
              section: "findings",
              label: "Findings",
              icon: <WarningAmberRoundedIcon />,
              question: "Mistakes in the docs, such as a doc declared twice, and advice",
            },
            ...(feedback
              ? [{ section: "feedback" as const, label: "Feedback", icon: <ChatBubbleOutlineRoundedIcon />, question: "What do users say? A prototype" }]
              : []),
            ...(updates
              ? [
                  {
                    section: "updates" as const,
                    label: "Updates",
                    icon: <CampaignOutlinedIcon />,
                    question: "What have users been told has changed? A prototype",
                  },
                ]
              : []),
          ],
        },
      ],
    },
    {
      label: "Problem",
      tag: { tag: "why", term: "problem-docs" },
      parts: [
        {
          items: [
            {
              section: "personas",
              label: "Personas",
              icon: <PersonaIcon size={20} />,
              question: "Who it serves, and how ready what they use is",
            },
            {
              section: "problems",
              label: "Problems",
              icon: <ProblemIcon size={20} />,
              question: "Why it exists: the problems it solves, and how ready what solves each is",
            },
          ],
        },
      ],
    },
    {
      label: "Solution",
      parts: [
        {
          label: "Product",
          tag: { tag: "what", term: "product-docs" },
          items: [
            {
              section: "features",
              label: "Features",
              icon: <WidgetsOutlinedIcon />,
              question: "What can it do? Areas, features and capabilities",
            },
            ...(state.initiatives.length || choices.initiative.some((i) => inProjects(i, projects))
              ? [
                  {
                    section: "initiatives" as const,
                    label: "Initiatives",
                    icon: <InitiativeIcon size={20} />,
                    question: "Bodies of work, such as the MVP, and how ready each is",
                  },
                ]
              : []),
            {
              section: "rules",
              label: "Rules",
              icon: <RuleRoundedIcon />,
              question: "What it must always or never do, and whether each rule holds",
            },
          ],
          sets: [
            {
              label: "Language",
              items: [
                {
                  section: "concepts",
                  label: "Concepts",
                  icon: <ConceptIcon size={20} />,
                  question: "The product's words: what each concept means",
                },
                ...(state.entries.length
                  ? [
                      {
                        section: "entries" as const,
                        label: "Entries",
                        icon: <EntryIcon size={20} />,
                        question: "The known things its concepts name, such as each topic or payment method. A prototype",
                      },
                    ]
                  : []),
              ],
            },
          ],
        },
        {
          label: "Technical",
          tag: { tag: "how", term: "technical-docs" },
          items: [
            {
              section: "technical-rules",
              label: "Rules",
              icon: <RuleRoundedIcon />,
              question: "What must always be true of how it's built, and whether each rule holds",
            },
            {
              section: "mechanisms",
              label: "Mechanisms",
              icon: <HubOutlinedIcon />,
              question: "How it works across a whole project or product",
            },
            {
              section: "components",
              label: "Components",
              icon: <ExtensionOutlinedIcon />,
              question: "The parts of the code, and what relies on each",
            },
          ],
        },
      ],
    },
    {
      label: "Risks",
      term: "risks",
      parts: [
        {
          items: [
            {
              section: "gaps",
              label: "Gaps",
              icon: <GapIcon />,
              question: "Everything written down as missing, product or technical, and what's at stake in each",
            },
            {
              section: "decisions",
              label: "Decisions",
              icon: <HelpOutlineRoundedIcon />,
              question: "What's still to decide, product or technical, and what each answer could change",
            },
            {
              section: "tradeoffs",
              label: "Tradeoffs",
              icon: <BalanceRoundedIcon />,
              question: "What was chosen on purpose, product or technical, with what it gave up for what",
            },
            {
              section: "rubric",
              label: "Stability rubric",
              icon: <StraightenRoundedIcon />,
              question: "What each stability level means and expects: what every gap, tradeoff and decision is measured against",
            },
          ],
        },
      ],
    },
  ];
  const row = (icon: ReactNode, label: string) => (
    <>
      <Box
        component="span"
        aria-hidden
        sx={{ display: "inline-flex", flex: "none", "& svg": { fontSize: 19, width: 19, height: 19, color: "inherit !important" } }}
      >
        {icon}
      </Box>
      <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>
        {label}
      </Box>
    </>
  );
  const link = (item: NavItem) => (
    <NavTip key={item.section} title={item.question}>
      <Box component="a" href={sectionHref(item.section)} onClick={onGo} aria-current={at === item.section ? "page" : undefined} sx={rowSx}>
        {row(item.icon, item.label)}
      </Box>
    </NavTip>
  );
  return (
    <Box component="nav" aria-label="Sections" sx={{ display: "flex", flexDirection: "column", px: 1.25, py: 1.75 }}>
      {groups.map((g, i) => (
        <Box
          key={i}
          component={g.label ? "section" : "div"}
          aria-label={g.label}
          sx={[{ display: "flex", flexDirection: "column", gap: 1 }, i > 0 && { mt: 2.25, pt: 2.25, borderTop: 1, borderColor: "divider" }]}
        >
          {/* A group's heading: small capitals, with its tag after it, or opening its word. */}
          {g.label ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, px: 1.25, pb: 0.25 }}>
              <Box component="span" sx={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "text.primary" }}>
                {g.term ? <Term id={g.term}>{g.label}</Term> : g.label}
              </Box>
              {g.tag ? <NavTag {...g.tag} /> : null}
            </Box>
          ) : null}
          {g.parts.map((p, j) => (
            <Box
              key={j}
              component={p.label ? "section" : "div"}
              aria-label={p.label}
              /* Parts under one heading, such as the solution's product and technical sides, are set a little apart. */
              sx={[{ display: "flex", flexDirection: "column", gap: "1px" }, j > 0 && { mt: 1 }]}
            >
              {p.label ? (
                <Box
                  sx={{ display: "flex", alignItems: "center", gap: 0.75, px: 1.25, pt: 0.25, pb: 0.5, fontSize: 12, fontWeight: 650, color: "text.secondary" }}
                >
                  {p.label}
                  {p.tag ? <NavTag {...p.tag} /> : null}
                </Box>
              ) : null}
              {p.items.map(link)}
              {p.sets?.map((s) => (
                <Box key={s.label} component="section" aria-label={s.label} sx={{ display: "flex", flexDirection: "column" }}>
                  <Box sx={{ px: 1.25, pt: 1, pb: 0.5, fontSize: 12, fontWeight: 600, color: "text.secondary" }}>{s.label}</Box>
                  {/* Set in beside a line, so they read as the heading's own and not more of the part's. */}
                  <Box sx={{ display: "flex", flexDirection: "column", gap: "1px", ml: 1.5, pl: 0.75, borderLeft: 1, borderColor: "divider" }}>
                    {s.items.map(link)}
                  </Box>
                </Box>
              ))}
            </Box>
          ))}
        </Box>
      ))}
    </Box>
  );
}

/* The question a nav heading answers, such as "why", quietly after it, with dots under it that open what that space holds and how it links to the others. */
function NavTag({ tag, term }: NavTagged) {
  return (
    <Box component="span" sx={{ fontSize: 11.5, fontWeight: 500, letterSpacing: 0, textTransform: "none", color: "text.disabled" }}>
      <Term id={term}>{tag}</Term>
    </Box>
  );
}

const rowSx: SystemStyleObject<Theme> = {
  display: "flex",
  alignItems: "center",
  gap: 1.25,
  px: 1.25,
  py: "7px",
  fontSize: 13.5,
  fontWeight: 550,
  color: "text.secondary",
  textDecoration: "none",
  borderRadius: "7px",
  "&:hover": { color: "text.primary", bgcolor: (t) => `color-mix(in srgb, ${t.vars.palette.text.primary} 4%, transparent)` },
  "&[aria-current=page]": { color: "primary.main", bgcolor: "surface.accentSoft" },
};

/*
 * A nav link's question, on hover or focus. Going there closes it: the link
 * keeps focus as the page changes, and a question left open would cover the
 * top of the page it opened.
 */
function NavTip({ title, children }: { title: string; children: ReactElement<{ onClick?: (e: MouseEvent) => void }> }) {
  const [open, setOpen] = useState(false);
  const link = cloneElement(children, {
    onClick: (e: MouseEvent) => {
      setOpen(false);
      children.props.onClick?.(e);
    },
  });
  return (
    <Tooltip title={title} placement="right" open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}>
      {link}
    </Tooltip>
  );
}
