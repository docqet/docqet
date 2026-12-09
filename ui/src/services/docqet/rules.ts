import { getAll, productPath, type Showing } from "./client";
import type { DocResource, EvidenceResource } from "./shared";

/* A kind of rule: what the rule says, as the server names and describes it. */
export type RuleKindResource = { id: string; name: string; description: string };

export type RuleResource = DocResource & {
  /* Its kind, or null for a kind there isn't, which its finding reports. */
  kind: RuleKindResource | null;
  capabilities: string[];
  concepts: string[];
  /* The constraints it respects. */
  respects: string[];
  gaps: string[];
  evidence: EvidenceResource;
  standings: Record<string, string>;
};

export const listRules = (showing: Showing, signal?: AbortSignal) => getAll<RuleResource>(productPath(showing, "/rules"), signal);
