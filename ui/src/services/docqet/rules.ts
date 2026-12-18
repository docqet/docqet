import { getAll, productPath, type Showing } from "./client";
import type { DocResource, EvidenceResource } from "./shared";

/* A document or clause a rule comes from: its name, and its http or https address, or null with none. */
export type ReferenceResource = { name: string; url: string | null };

export type RuleResource = DocResource & {
  /* What it's on: what the software does, or how it's built. */
  kind: "product" | "technical";
  /* The law, contract or policy it comes from, or null for a rule that's the business's or the team's own. */
  source: string | null;
  references: ReferenceResource[];
  /* What follows it, by ID: capabilities for a product rule, mechanisms and components for a technical one. */
  capabilities: string[];
  /* The areas that follow it for every feature in them, and those features with something started. */
  areas: string[];
  features: string[];
  mechanisms: string[];
  components: string[];
  concepts: string[];
  gaps: string[];
  evidence: EvidenceResource;
  /* How each doc that follows it stands on it, by reference, such as `capability:invoices`. */
  standings: Record<string, string>;
};

export const listRules = (showing: Showing, signal?: AbortSignal) => getAll<RuleResource>(productPath(showing, "/rules"), signal);
