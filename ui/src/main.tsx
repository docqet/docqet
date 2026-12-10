// docqet:implements component:ui
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import App from "./App";
import { startGuide } from "./guide";
import { Baseline } from "./components/Baseline";
import theme from "./theme";

/* The guide is read as the app starts, so what a word means is there by the time anyone hovers one. */
startGuide();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Light or dark follows the system until someone picks one with the toggle in the top bar, which this browser remembers. */}
    <ThemeProvider theme={theme} defaultMode="system" noSsr>
      <Baseline />
      <App />
    </ThemeProvider>
  </StrictMode>,
);
