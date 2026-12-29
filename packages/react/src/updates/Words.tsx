import type { ReactNode } from "react";

/*
 * An update's words: paragraphs, lists, bold and links, and nothing else.
 * Anything else stays as it was typed, and none of it is ever HTML.
 */
export function Words({ children }: { children: string }) {
  const blocks = children.replace(/\r\n?/g, "\n").split(/\n{2,}/);
  return blocks.map((block, i) => <Block key={i} lines={block.split("\n").filter((l) => l.trim())} />);
}

const BULLET = /^\s*[-*+]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;

/* Lines that are a list are one, and lines that aren't are a paragraph, even with no blank line between. */
function Block({ lines }: { lines: string[] }) {
  const runs: { mark?: RegExp; lines: string[] }[] = [];
  for (const line of lines) {
    const mark = [BULLET, NUMBER].find((m) => m.test(line));
    const last = runs.at(-1);
    if (last && last.mark === mark) last.lines.push(line);
    else runs.push({ mark, lines: [line] });
  }
  return runs.map(({ mark, lines }, i) => {
    if (!mark) return <p key={i}>{inline(lines.join(" "))}</p>;
    const List = mark === NUMBER ? "ol" : "ul";
    return (
      <List key={i}>
        {lines.map((l, n) => (
          <li key={n}>{inline(l.replace(mark, ""))}</li>
        ))}
      </List>
    );
  });
}

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/).map((part, i) => {
    const bold = /^\*\*(.+)\*\*$/.exec(part);
    if (bold) return <strong key={i}>{inline(bold[1])}</strong>;
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (!link) return part;
    const to = destination(link[2]);
    if (!to) return link[1];
    return (
      <a key={i} href={to.href} {...(to.own ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
        {link[1]}
      </a>
    );
  });
}

/* Where a link goes: a page of the app's own, from a path, or a web or email address. Nothing else is a link, so none can run script. */
function destination(href: string): { href: string; own: boolean } | null {
  if (href.startsWith("/")) return new URL(href, window.location.origin).origin === window.location.origin ? { href, own: true } : null;
  return /^(https?:\/\/|mailto:)/i.test(href) ? { href, own: false } : null;
}
