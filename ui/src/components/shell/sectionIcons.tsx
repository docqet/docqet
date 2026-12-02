import type { ReactNode } from "react";
import BalanceRoundedIcon from "@mui/icons-material/BalanceRounded";
import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import StairsRoundedIcon from "@mui/icons-material/StairsRounded";
import TrendingUpRoundedIcon from "@mui/icons-material/TrendingUpRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import { ConceptIcon } from "../Concepts";
import { PersonaIcon } from "../Personas";
import { ConstraintIcon, ProblemIcon } from "../names";
import { InitiativeIcon } from "./Scope";
import { GapIcon } from "../left/LeftMark";
import type { Section } from "../../routes";

/*
 * Each section's icon, as the side nav shows it beside its name, so a list
 * page's heading carries the same one and says at a glance which page it
 * is. The side nav and top bar still set their own; keep them the same.
 */
export const SECTION_ICONS: Record<Section, ReactNode> = {
  overview: <InsightsOutlinedIcon />,
  map: <HubOutlinedIcon />,
  steps: <TrendingUpRoundedIcon />,
  findings: <WarningAmberRoundedIcon />,
  personas: <PersonaIcon size={20} />,
  problems: <ProblemIcon size={20} />,
  constraints: <ConstraintIcon size={20} />,
  features: <WidgetsOutlinedIcon />,
  initiatives: <InitiativeIcon size={20} />,
  rules: <RuleRoundedIcon />,
  language: <ConceptIcon size={20} />,
  mechanisms: <HubOutlinedIcon />,
  components: <ExtensionOutlinedIcon />,
  gaps: <GapIcon />,
  decisions: <HelpOutlineRoundedIcon />,
  tradeoffs: <BalanceRoundedIcon />,
  rubric: <StairsRoundedIcon />,
  glossary: <HelpOutlineRoundedIcon />,
};
