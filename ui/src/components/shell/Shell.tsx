import { cloneElement, useState, type MouseEvent, type ReactElement, type ReactNode } from "react";
import BalanceRoundedIcon from "@mui/icons-material/BalanceRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import MenuRoundedIcon from "@mui/icons-material/MenuRounded";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import StairsRoundedIcon from "@mui/icons-material/StairsRounded";
import SignalCellularAltRoundedIcon from "@mui/icons-material/SignalCellularAltRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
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
import { ConstraintIcon, ProblemIcon } from "../names";
import ProductPicker, { type ProductChoice } from "./ProductPicker";
import { InitiativeIcon, ScopeButton, ScopeDrawer, type ScopePart } from "./Scope";
import { scopeRelation, type Scope, type ScopeChoices } from "../../scope";
import { followLink, navigate, sectionHref, sectionOf, sideOf, docHref, type Route, type Section, type Side } from "../../routes";
import Search, { type Selection } from "./Search";
import { find, pageHref, type DocqetState, type Product } from "../../state";
import { GapIcon } from "../left/LeftMark";
import { Term } from "../term/Term";
import type { TermId } from "../term/terms";

/*
 * Every view's frame: a bar across the top that says where the reader is and
 * lets them find anything (the product, search, the glossary) and shows the
 * scope, with how many things are in it, so it's never out of sight that
 * every page follows it, opening the panel it's changed in from the right
 * edge; a nav down the side for which question they're asking; and the view
 * itself filling the rest. The view scrolls on its own, so the bar and the
 * nav stay put. Below md the nav folds into a drawer, opened from a button at
 * the start of the bar, and on a phone the bar wraps, putting the product on
 * a line of its own. Clicks on in-app links anywhere inside
 * move without reloading.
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
  const scopeProps = { scope, choices, product, showing: state.projects, onProjects };
  const select = (s: Selection) => {
    if ("pick" in s) navigate(pageHref(s.pick));
    else if ("rule" in s) navigate(docHref("rule", s.rule));
    else if ("href" in s) navigate(s.href);
    else onProjects([s.project]);
  };
  const nav = <SideNav state={state} at={sectionOf(route)} side={sideShowing(state, route)} onGo={() => setDrawer(false)} />;
  return (
    <Box
      onClick={followLink}
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "220px minmax(0, 1fr)" },
        gridTemplateRows: "auto minmax(0, 1fr)",
        gridTemplateAreas: { xs: '"top" "main"', md: '"top top" "side main"' },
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
        <Tooltip title="What each stability level means and expects">
          <Box
            component="a"
            href={sectionHref("rubric")}
            aria-label="Stability rubric"
            aria-current={route.kind === "section" && route.section === "rubric" ? "page" : undefined}
            sx={barIconSx}
          >
            <StairsRoundedIcon sx={{ fontSize: 20 }} />
          </Box>
        </Tooltip>
        <Tooltip title="What Docqet's words mean">
          <Box
            component="a"
            href={sectionHref("glossary")}
            aria-label="Glossary"
            aria-current={route.kind === "section" && route.section === "glossary" ? "page" : undefined}
            sx={barIconSx}
          >
            <HelpOutlineRoundedIcon sx={{ fontSize: 20 }} />
          </Box>
        </Tooltip>
        <ColorSchemeToggle />
      </Box>
      {wide ? (
        <Box sx={{ gridArea: "side", minHeight: 0, overflowY: "auto", bgcolor: "background.paper", borderRight: 1, borderColor: "divider" }}>{nav}</Box>
      ) : (
        <Drawer
          open={drawer}
          onClose={() => setDrawer(false)}
          slotProps={{ paper: { sx: { width: 260, bgcolor: "background.paper", backgroundImage: "none" } } }}
        >
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minHeight: 56, px: 2, borderBottom: 1, borderColor: "divider" }}>
            <Logo />
          </Box>
          {nav}
        </Drawer>
      )}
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
      </Box>
      <ScopeDrawer {...scopeProps} open={scoping !== null} focus={scoping?.focus ?? null} onClose={() => setScoping(null)} />
    </Box>
  );
}

/* The side the reader is on, if any: the one a sided section is showing, or the kind of the gap, decision or tradeoff whose page is open. */
function sideShowing(state: DocqetState, route: Route): Side | null {
  if (route.kind !== "doc") return sideOf(route);
  const list = route.doc === "gap" ? state.gaps : route.doc === "decision" ? state.decisions : route.doc === "tradeoff" ? state.tradeoffs : [];
  return find<{ id: string; kind: Side }>(list, route.id)?.kind ?? null;
}

type NavItem = { section: Section; side?: Side; label: string; icon: ReactNode; question: string };
/* A row that folds links under it, such as a side's risks: closed until it's chosen, or until one of its links is the page. */
type NavFold = { key: string; label: string; icon: ReactNode; question: string; items: NavItem[] };
/* Which question a heading answers, such as "why", and the word that says what that means. */
type NavTagged = { tag: string; term: TermId };
/* A run of links, under a sub-heading if it has one, such as "Product · what", and ending in a fold if it has one. */
type NavPart = { label?: string; tag?: NavTagged; items: NavItem[]; fold?: NavFold };
/* A group of the side nav: its heading, if any, with the question it answers, such as "Problem · why", and its parts. */
type NavGroup = { label?: string; tag?: NavTagged; parts: NavPart[] };

/*
 * Which question the reader is asking: a link per section, with no counts,
 * so it reads as places rather than a dashboard. The overview, the map, steps and findings span everything,
 * so they're at the top, under no heading. Then the problem, why the
 * software exists, then the solution, in two parts: the product, what it
 * does seen from outside, and the technical side, how it's built seen from
 * inside. Reading down goes from why to what to how, and each heading says
 * which, its "why", "what" or "how" opening what that space holds and how
 * it links to the others. Each part of the solution ends with its risks, a row that folds
 * its gaps, decisions and tradeoffs, since each is scored as a risk: the
 * same three pages, showing one side. `at` and `side` say which link is
 * lit. `onGo` runs when one is chosen, to close the drawer.
 */
function SideNav({ state, at, side, onGo }: { state: DocqetState; at: Section; side: Side | null; onGo: () => void }) {
  /* Which folds someone opened or closed. One nobody has is open while one of its links is the page. */
  const [folded, setFolded] = useState<Record<string, boolean>>({});
  /* A side's risks: its gaps, decisions and tradeoffs, each a link to its page showing only that side. */
  const risks = (on: Side): NavFold => ({
    key: on,
    label: "Risks",
    icon: <SignalCellularAltRoundedIcon />,
    question: `What's missing, undecided or given up on purpose on the ${on} side, each scored as a risk`,
    items: [
      {
        section: "gaps",
        side: on,
        label: "Gaps",
        icon: <GapIcon />,
        question: `Everything written down as missing on the ${on} side, and what's at stake in each`,
      },
      {
        section: "decisions",
        side: on,
        label: "Decisions",
        icon: <HelpOutlineRoundedIcon />,
        question: `What's still to decide on the ${on} side, and what each answer could change`,
      },
      {
        section: "tradeoffs",
        side: on,
        label: "Tradeoffs",
        icon: <BalanceRoundedIcon />,
        question: `What was chosen on purpose on the ${on} side, with what it gave up for what`,
      },
    ],
  });
  const groups: NavGroup[] = [
    {
      parts: [
        {
          items: [
            { section: "overview", label: "Overview", icon: <InsightsOutlinedIcon />, question: "How is it doing?" },
            { section: "map", label: "Map", icon: <HubOutlinedIcon />, question: "How does it all fit together?" },
            {
              section: "steps",
              label: "Steps",
              icon: <TrendingUpRoundedIcon />,
              question: "What would make it more ready",
            },
            {
              section: "findings",
              label: "Findings",
              icon: <WarningAmberRoundedIcon />,
              question: "Contradictions and mistakes in the docs, and advice",
            },
          ],
        },
      ],
    },
    {
      label: "Problem",
      tag: { tag: "why", term: "problem-space" },
      parts: [
        {
          items: [
            {
              section: "personas",
              label: "Personas",
              icon: <PersonaIcon size={20} />,
              question: "Who it serves, and how ready it is for them",
            },
            {
              section: "problems",
              label: "Problems",
              icon: <ProblemIcon size={20} />,
              question: "Why it exists: the problems it solves, and how ready what solves each is",
            },
            {
              section: "constraints",
              label: "Constraints",
              icon: <ConstraintIcon size={20} />,
              question: "The rules from outside it must keep to: laws, contracts and facts nobody here can change by deciding to",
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
          tag: { tag: "what", term: "solution-product" },
          items: [
            {
              section: "features",
              label: "Features",
              icon: <WidgetsOutlinedIcon />,
              question: "What can it do? Areas, features and capabilities",
            },
            ...(state.initiatives.length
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
              question: "The promises it keeps, which the business decided, and whether each holds",
            },
            {
              section: "language",
              label: "Language",
              icon: <ConceptIcon size={20} />,
              question: "The product's words: what each concept means",
            },
          ],
          fold: risks("product"),
        },
        {
          label: "Technical",
          tag: { tag: "how", term: "solution-technical" },
          items: [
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
          fold: risks("technical"),
        },
      ],
    },
  ];
  const lit = (item: NavItem) => at === item.section && (!item.side || item.side === side);
  const row = (icon: ReactNode, label: string, after?: ReactNode) => (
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
      {after}
    </>
  );
  const link = (item: NavItem) => (
    <NavTip key={`${item.section}:${item.side ?? ""}`} title={item.question}>
      <Box component="a" href={sectionHref(item.section, { kind: item.side })} onClick={onGo} aria-current={lit(item) ? "page" : undefined} sx={rowSx}>
        {row(item.icon, item.label)}
      </Box>
    </NavTip>
  );
  const fold = (f: NavFold) => {
    const here = f.items.some(lit);
    const open = folded[f.key] ?? here;
    const list = `nav-fold-${f.key}`;
    return (
      <Box key={f.key} sx={{ display: "flex", flexDirection: "column", gap: "1px" }}>
        <NavTip title={f.question}>
          <Box
            component="button"
            type="button"
            aria-expanded={open}
            aria-controls={list}
            onClick={() => setFolded((was) => ({ ...was, [f.key]: !open }))}
            sx={[
              rowSx,
              { width: "100%", font: "inherit", textAlign: "left", border: 0, bgcolor: "transparent", cursor: "pointer" },
              here && !open && { color: "primary.main" },
            ]}
          >
            {row(
              f.icon,
              f.label,
              <ExpandMoreRoundedIcon
                aria-hidden
                sx={{
                  fontSize: "18px !important",
                  mr: -0.5,
                  color: "text.disabled",
                  transform: open ? "none" : "rotate(-90deg)",
                  transition: "transform 150ms",
                }}
              />,
            )}
          </Box>
        </NavTip>
        {/* Folded links: indented to the middle of the icons above, with a line down the side. */}
        <Box
          id={list}
          hidden={!open}
          sx={{ flexDirection: "column", gap: "1px", ml: "19px", pl: 0.5, borderLeft: 1, borderColor: "divider", "&:not([hidden])": { display: "flex" } }}
        >
          {f.items.map(link)}
        </Box>
      </Box>
    );
  };
  return (
    <Box component="nav" aria-label="Sections" sx={{ display: "flex", flexDirection: "column", px: 1.25, py: 1.75 }}>
      {groups.map((g, i) => (
        <Box
          key={i}
          component={g.label ? "section" : "div"}
          aria-label={g.label}
          sx={[{ display: "flex", flexDirection: "column", gap: 1 }, i > 0 && { mt: 2.25, pt: 2.25, borderTop: 1, borderColor: "divider" }]}
        >
          {/* A group's heading: small capitals, with its tag after it. */}
          {g.label ? (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, px: 1.25, pb: 0.25 }}>
              <Box component="span" sx={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "text.primary" }}>
                {g.label}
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
              {p.fold ? fold(p.fold) : null}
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
