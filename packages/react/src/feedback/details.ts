/* What an app sends about something that broke. An issue where nothing broke has only the browser and the messages. */
export type ErrorDetails = { message: string; stack: string; browser: string; messages: AppMessage[] };
export type AppMessage = { level: "warn" | "error"; text: string };

/* The most of each the server keeps. What's longer is cut before the user sees it, so they see what's sent. */
export const MAX_SHORT = 500;
const MAX_MESSAGE = 1000;
const MAX_STACK = 10_000;
const MAX_MESSAGES = 20;

/* text, cut to max characters, never through the middle of one. */
export const cut = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, "")}…`);

/*
 * text without what most often says who someone is: email addresses, IDs, and
 * whatever is in an address after its path. A name in it is still there.
 * docqet:gap gap:error-details-can-name-someone
 */
export const withoutIds = (text: string) =>
  text
    /* A password in an address, then its query and fragment, up to a line and column. */
    .replace(/(:\/\/)[^\s/@]{1,200}@/g, "$1")
    .replace(/([\w)\]}/.~%-])(?:\?[\w.~%[\]-]*(?:=|&)|#)[^\s"'`)]*?(?=(?::\d+){0,2}(?:[\s"'`)]|$))/g, "$1")
    .replace(/[^\s@<>()[\]"'`=:,;/]{1,64}(?:@|%40)[^\s@<>()[\]"'`:,;/]{1,190}\.[^\s@<>()[\]"'`:,;/.]{2,24}/g, "[email]")
    .replace(/\b[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\b/gi, "[id]")
    /* A long run of letters with digits in it, unless it's a file's name. */
    .replace(/(?<![\w-])(?=[\w-]*\d)[\w-]{16,}(?![\w-]|\.(?:[cm]?[jt]sx?|css|html|vue|svelte)\b)/gi, "[id]")
    /* A number that's a part of an address, or a long one that isn't a column. */
    .replace(/(?<=\/)\d+(?=[/\s"'`),.]|$)/g, "[id]")
    .replace(/(?<![\w.:]|:\d{1,6}:)\d{6,}(?![\w])/g, "[id]");

/* Cleaned first with the app's own, which sees what was there, and then with ours. Cutting before as well keeps a huge one quick. */
const cleaned = (text: string, max: number, clean?: (text: string) => string) => {
  let kept = cut(text, max * 4);
  try {
    kept = clean ? String(clean(kept)) : kept;
  } catch {
    /* What the app couldn't clean is left out, rather than sent as it was, or keeping the form from opening. */
    return "";
  }
  return cut(withoutIds(kept), max);
};

/* What was logged, on one line, as the console would show it. An object isn't opened, since it can hold anything. */
const said = (value: unknown): string => {
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (value === null || typeof value !== "object") return typeof value === "function" ? "{…}" : String(value);
  return "{…}";
};
const line = (values: unknown[]) => {
  const rest = [...values];
  let first = rest.shift();
  if (typeof first === "string")
    first = first.replace(/%([sdifoOc%])/g, (whole, kind) =>
      kind === "%" ? "%" : !rest.length ? whole : kind === "c" ? (rest.shift(), "") : said(rest.shift()),
    );
  return [said(first), ...rest.map(said)].join(" ").trim();
};

/*
 * Keeps the app's last warnings and errors in kept, in memory only, until the
 * function it returns is called. They go nowhere unless the user sends
 * feedback with them.
 */
export function watchMessages(kept: AppMessage[]): () => void {
  const keep = (level: AppMessage["level"], values: unknown[]) => {
    kept.push({ level, text: cut(`${new Date().toTimeString().slice(0, 8)} ${line(values)}`, MAX_MESSAGE * 4) });
    if (kept.length > MAX_MESSAGES) kept.shift();
  };
  let watching = true;
  const undo = (["warn", "error"] as const).map((level) => {
    const own = console[level];
    const watched = (...values: unknown[]) => {
      own.apply(console, values);
      try {
        if (watching) keep(level, values);
      } catch {
        /* Something that can't be read is left out, never a new error in the app. */
      }
    };
    console[level] = watched;
    return () => {
      if (console[level] === watched) console[level] = own;
    };
  });
  const broke = (e: ErrorEvent) => keep("error", [e.error ?? e.message]);
  const refused = (e: PromiseRejectionEvent) => keep("error", [e.reason]);
  window.addEventListener("error", broke);
  window.addEventListener("unhandledrejection", refused);
  return () => {
    watching = false;
    undo.forEach((u) => u());
    window.removeEventListener("error", broke);
    window.removeEventListener("unhandledrejection", refused);
  };
}

/*
 * Where an error broke as "function, file:line:column" lines, whichever
 * browser it's from. Some start it with the message, which can have anything in
 * it, so only what's surely a line of code is kept.
 */
const frames = (error: Error) => {
  const heading = said(error);
  const stack = error.stack ?? "";
  const lines = (stack.startsWith(heading) ? stack.slice(heading.length) : stack).split("\n").map((l) => l.trim());
  const each = lines.some((l) => l.startsWith("at ")) ? /^at (?:(.*?) \()?(.*?)\)?$/ : /^([^@]*)@(.*(?::\d+|\[native code\]))$/;
  return lines
    .flatMap((l) => {
      const at = each.exec(l);
      if (!at) return [];
      const place = at[2].replace(/^[a-z-]+:\/\/[^/]*\//i, "/");
      return [at[1] ? `${at[1]}, ${place}` : place];
    })
    .join("\n");
};

const BROWSERS: [RegExp, string][] = [
  [/(?:Edg|EdgA|EdgiOS)\/(\d+)/, "Edge"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/(?:Firefox|FxiOS)\/(\d+)/, "Firefox"],
  [/(?:Chrome|CriOS)\/(\d+)/, "Chrome"],
  [/Version\/(\d+).*Safari/, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad/, "iOS"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X/, "macOS"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

/* Which browser it is, such as "Chrome 143 on Windows", rather than all it says about itself. */
export const browserOf = (agent: string) => {
  const browser = BROWSERS.map(([is, name]) => ({ name, version: is.exec(agent)?.[1] })).find((b) => b.version);
  const system = SYSTEMS.find(([is]) => is.test(agent))?.[1];
  const known = [browser && `${browser.name} ${browser.version}`, system].filter(Boolean).join(" on ");
  return known || cut(agent, MAX_SHORT);
};

/* What broke, or, with no error, only the browser and the messages, as it will be sent. */
export function detailsOf(error: unknown, messages: AppMessage[], clean?: (text: string) => string): ErrorDetails {
  const message =
    error === undefined ? "" : (error instanceof Error || typeof error === "string") && said(error) ? said(error) : "Something broke, without saying what";
  return {
    message: cleaned(message, MAX_MESSAGE, clean),
    stack: cleaned(error instanceof Error ? frames(error) : "", MAX_STACK, clean),
    browser: browserOf(navigator.userAgent),
    messages: messages.map(({ level, text }) => ({ level, text: cleaned(text, MAX_MESSAGE, clean) })),
  };
}
