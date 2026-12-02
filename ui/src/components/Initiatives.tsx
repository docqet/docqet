import type { Capability, DocqetState } from "../state";

/*
 * The initiatives some capabilities are part of, each once, in the order
 * state lists them: what a feature, area, rule, concept or gap is part of,
 * worked out from its capabilities.
 */
export const initiativesOf = (state: DocqetState, capabilities: Capability[]): string[] => {
  const ids = new Set(capabilities.flatMap((c) => c.initiatives));
  return state.initiatives.filter((i) => ids.has(i.id)).map((i) => i.id);
};
