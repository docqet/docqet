import { getOne, productPath, type Showing } from "./client";
import type { ExposureResource, MaturityResource, ReadinessResource, RiskSummaryResource } from "./shared";

export type StatusResource = {
  maturity: MaturityResource;
  readiness: ReadinessResource;
  exposure: ExposureResource;
  risk: RiskSummaryResource;
  counts: Record<string, unknown>;
};

/*
 * The figures of what's showing, or, with `forRef`, of the capabilities it
 * names: several references, comma-separated, for those they share. With
 * `inRef`, one of its parts, the steps are that part's, while the figures
 * stay its own.
 */
export const getStatus = (showing: Showing, forRef?: string | null, signal?: AbortSignal, inRef?: string | null) =>
  getOne<StatusResource>(productPath(showing, "/status", { ...(forRef ? { for: forRef } : {}), ...(inRef ? { in: inRef } : {}) }), signal);
