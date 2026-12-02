import type { Theme } from "@mui/material/styles";
import type { SystemStyleObject } from "@mui/system";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import gherkin from "highlight.js/lib/languages/gherkin";
import { common, createLowlight } from "lowlight";

/*
 * Highlighting in the theme's colors, for highlight.js's `hljs-*` classes,
 * wherever code is shown: keywords in the accent, names being declared in
 * blue, types in tan, strings in teal, numbers and literals in amber,
 * attributes in sky, and comments and punctuation faint.
 */
export const hljsSx: SystemStyleObject<Theme> = {
  "& :is(.hljs-comment, .hljs-quote)": { color: "text.disabled", fontStyle: "italic" },
  "& :is(.hljs-keyword, .hljs-selector-tag, .hljs-doctag)": { color: "primary.main" },
  "& :is(.hljs-title, .hljs-section, .hljs-selector-id, .hljs-selector-class)": { color: "persona.main" },
  "& :is(.hljs-type, .hljs-built_in, .hljs-title.class_)": { color: "constraint.main" },
  "& :is(.hljs-string, .hljs-regexp, .hljs-char, .hljs-template-tag)": { color: "concept.main" },
  "& :is(.hljs-number, .hljs-literal, .hljs-symbol, .hljs-variable.constant_)": { color: "warning.main" },
  "& :is(.hljs-attr, .hljs-attribute, .hljs-property, .hljs-name)": { color: "problem.main" },
  "& :is(.hljs-meta, .hljs-operator, .hljs-punctuation)": { color: "text.secondary" },
  "& .hljs-addition": { color: "success.main" },
  "& .hljs-deletion": { color: "error.main" },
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
