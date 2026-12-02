import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import gherkin from "highlight.js/lib/languages/gherkin";
import { common, createLowlight } from "lowlight";

/* Highlighting in the theme's colors, for highlight.js's `hljs-*` classes, wherever code is shown. */
export const hljsSx: SystemStyleObject<Theme> = {
  "& :is(.hljs-comment, .hljs-quote)": { color: "text.disabled", fontStyle: "italic" },
  "& :is(.hljs-keyword, .hljs-selector-tag, .hljs-built_in, .hljs-type)": { color: "primary.main" },
  "& :is(.hljs-string, .hljs-regexp, .hljs-symbol)": { color: "concept.main" },
  "& :is(.hljs-number, .hljs-literal)": { color: "warning.main" },
  "& :is(.hljs-title, .hljs-attr, .hljs-property)": { color: "persona.main" },
  "& .hljs-meta": { color: "text.secondary" },
};

/* The languages code in a repository is highlighted in: highlight.js's common ones, which Markdown's code blocks use too, and the few more annotations often sit in. */
export const lowlight = createLowlight(common);
lowlight.register({ dockerfile, gherkin });

/* The language for each file extension, or whole file name, highlight.js doesn't guess from its name already. */
const BY_NAME: Record<string, string> = {
  dockerfile: "dockerfile",
  makefile: "makefile",
  feature: "gherkin",
  tsx: "typescript",
  jsx: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  yml: "yaml",
  h: "c",
  hpp: "cpp",
  cc: "cpp",
  kt: "kotlin",
  kts: "kotlin",
  rs: "rust",
  rb: "ruby",
  py: "python",
  cs: "csharp",
  sh: "bash",
  zsh: "bash",
  md: "markdown",
  html: "xml",
  svg: "xml",
  vue: "xml",
  toml: "ini",
  tf: "ini",
};

/* The language a file is in, from its name, or plain text when it's none highlight.js knows. */
export function languageOf(file: string): string {
  const name = file.slice(file.lastIndexOf("/") + 1).toLowerCase();
  const ext = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : name;
  const language = BY_NAME[name] ?? BY_NAME[ext] ?? ext;
  return lowlight.registered(language) ? language : "plaintext";
}
