import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { inlineCodeSx, markdownSx } from "../markdown/Markdown";
import type { TermRef } from "../../guide";

/*
 * The guide's own Markdown, such as a term's expanded text, styled as a doc's
 * body is. Its links are `[text](id)`, to a term or `term/value`: `link` says
 * where one goes, or leaves it as its text where nothing can be clicked, as
 * in a hover-only popover. `inline` is for a sentence inside a line, such as
 * an example, with no paragraph around it.
 * docqet:implements capability:look-up-a-docqet-word
 */
export function GuideMarkdown({
  text,
  link,
  inline = false,
  sx,
}: {
  text: string | null | undefined;
  link?: ((ref: TermRef) => string) | null;
  inline?: boolean;
  sx?: SxProps<Theme>;
}) {
  if (!text?.trim()) return null;
  const components: Components = {
    a: ({ href, children }) => (href && link && !/^[a-z]+:/i.test(href) ? <a href={link(href)}>{children}</a> : <>{children}</>),
    /* Raw HTML and images aren't the guide's, so they never show. */
    img: () => null,
    ...(inline ? { p: ({ children }) => <>{children}</> } : {}),
  };
  const markdown = (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
      {text.trim()}
    </ReactMarkdown>
  );
  if (inline)
    return (
      <Box
        component="span"
        sx={[{ "& code": inlineCodeSx, "& strong": { fontWeight: 650 }, "& a": { color: "primary.main" } }, ...(Array.isArray(sx) ? sx : [sx])]}
      >
        {markdown}
      </Box>
    );
  return <Box sx={[markdownSx, { mt: 0, fontSize: "inherit", "& a": { color: "primary.main" } }, ...(Array.isArray(sx) ? sx : [sx])]}>{markdown}</Box>;
}
