import type { ReactNode } from "react";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import ExtensionOutlinedIcon from "@mui/icons-material/ExtensionOutlined";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import HubOutlinedIcon from "@mui/icons-material/HubOutlined";
import InsightsOutlinedIcon from "@mui/icons-material/InsightsOutlined";
import RuleRoundedIcon from "@mui/icons-material/RuleRounded";
import StraightenRoundedIcon from "@mui/icons-material/StraightenRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import { ConceptIcon } from "../Concepts";
import { PersonaIcon } from "../Personas";
import { EntryIcon, ProblemIcon } from "../names";
import { InitiativeIcon } from "./Scope";
import { LeftMark } from "../left/LeftMark";
import type { Section } from "../../routes";

/*
 * Each section's icon, as the side nav shows it beside its name, so a list
 * page's heading carries the same one and says at a glance which page it
 * is. A section of one kind has the kind's icon in the kind's color, as
 * wherever one of its docs is named; the rest take the heading's violet. The
 * side nav and top bar still set their own; keep them the same.
 */
export const SECTION_ICONS: Record<Section, ReactNode> = {
  overview: <InsightsOutlinedIcon />,
  map: <HubOutlinedIcon />,
  findings: <WarningAmberRoundedIcon />,
  feedback: <ChatBubbleOutlineRoundedIcon />,
  updates: <CampaignOutlinedIcon />,
  personas: <PersonaIcon size={20} />,
  problems: <ProblemIcon size={20} />,
  features: <WidgetsOutlinedIcon sx={{ color: "secondary.main" }} />,
  initiatives: <InitiativeIcon size={20} />,
  rules: <RuleRoundedIcon sx={{ color: "text.secondary" }} />,
  "technical-rules": <RuleRoundedIcon sx={{ color: "text.secondary" }} />,
  concepts: <ConceptIcon size={20} />,
  entries: <EntryIcon size={20} />,
  mechanisms: <HubOutlinedIcon sx={{ color: "text.secondary" }} />,
  components: <ExtensionOutlinedIcon sx={{ color: "text.secondary" }} />,
  gaps: <LeftMark kind="product-gap" decorative />,
  decisions: <LeftMark kind="decision" decorative />,
  tradeoffs: <LeftMark kind="tradeoff" decorative />,
  rubric: <StraightenRoundedIcon />,
  guide: <HelpOutlineRoundedIcon />,
};
