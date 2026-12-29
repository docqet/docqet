import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_TEXT, themeStyle, type CapabilityRef, type ColorScheme, type StabilityConfig, type StabilityText } from "./config";

type Stability = Omit<StabilityConfig, "text"> & { text: StabilityText };

const Context = createContext<Stability | null>(null);

/*
 * Says how stable the parts of an app are, from the levels its capabilities
 * have in Docqet. Put it around the app, then a <StabilityMark> or a
 * <StabilityBanner> beside each part.
 * docqet:implements capability:mark-stability-in-an-app
 */
export function StabilityProvider({ children, ...config }: StabilityConfig & { children: ReactNode }) {
  return <Context.Provider value={{ ...config, text: { ...DEFAULT_TEXT, ...config.text } }}>{children}</Context.Provider>;
}

/* What's shown for a capability, or null when nothing is: it's a draft, or GA in an app that doesn't mark that. */
export function useStability(of: CapabilityRef, name?: string) {
  const config = useContext(Context);
  if (!config) throw new Error("Stability is used outside of a <StabilityProvider>");
  const { levels, showGa = false, text, theme, colorScheme = "light" } = config;
  const found = levels[of];
  if (!found || (found.level === "ga" && !showGa)) return null;
  const look = (scheme: ColorScheme = colorScheme) => ({ "data-scheme": scheme, "data-level": found.level, style: themeStyle(theme) });
  return { level: found.level, called: name ?? found.name, words: text.levels[found.level], text, look };
}
