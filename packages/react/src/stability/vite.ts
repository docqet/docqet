import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import type { CapabilityRef, StabilityLevel, StabilityLevels } from "./config";

/* Node runs this file as it is, with no bundler to find the library's others, so it can take only types from them. */
const KNOWN: Record<string, StabilityLevel | "draft"> = { Draft: "draft", Prototype: "prototype", Alpha: "alpha", Beta: "beta", GA: "ga" };

const LEVELS_MODULE = "@docqet/react/stability/levels";
const MADE = `\0${LEVELS_MODULE}`;

/* A comment, which names nothing, or a whole reference in quotes, however it's mistyped. */
const NAMED = /\/\*[\s\S]*?\*\/|(?<!:)\/\/.*|(["'`])(capability:(?:(?!\1).)+)\1/g;

export type DocqetOptions = {
  /* The Docqet project's folder, from the app's. The app's own by default. */
  root?: string;
  /* Reads the product's other projects too, from the Docqet server, for an app whose capabilities another repository declares. */
  product?: boolean;
};

type Declared = Map<string, { name: string; level: StabilityLevel | "draft" }>;

/*
 * Reads each capability's name and level from Docqet as the app is built, so
 * what a mark says is what was declared for the code it's in. A capability the
 * app names that Docqet doesn't have fails the build.
 * docqet:implements capability:mark-stability-in-an-app
 * docqet:tradeoff levels-read-when-built
 */
export function docqet({ root = ".", product = false }: DocqetOptions = {}): Plugin {
  let folder = root;
  let declared: Declared | undefined;
  const read = () => (declared ??= ask(folder, product));
  return {
    name: "docqet",
    /* Before the app's code is compiled, and before the stand-in is found. */
    enforce: "pre",
    configResolved(config) {
      folder = resolve(config.root, root);
    },
    resolveId: (id) => (id === LEVELS_MODULE ? MADE : undefined),
    load(id) {
      if (id !== MADE) return;
      /* Drafts stay out of the app: nobody using it should find what hasn't been started. */
      const levels: StabilityLevels = {};
      for (const [ref, { name, level }] of read()) if (level !== "draft") levels[ref as CapabilityRef] = { name, level };
      return `export default ${JSON.stringify(levels)};`;
    },
    transform(code, id) {
      if (id.includes("/node_modules/") || !/\.[jt]sx?(\?|$)/.test(id)) return;
      for (const [, , ref] of code.matchAll(NAMED)) {
        /* One put together as the app runs can't be looked up here. */
        if (!ref || ref.includes("${") || read().has(ref)) continue;
        const near = nearest(ref, [...read().keys()]);
        this.error(`Docqet has no ${ref}.${near ? ` Did you mean ${near}?` : ""}`);
      }
    },
  };
}

function ask(folder: string, product: boolean): Declared {
  const args = ["list", "capabilities", "--json", ...(product ? ["--product"] : [])];
  let said: string;
  try {
    said = execFileSync("docqet", args, { cwd: folder, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 64 * 1024 * 1024 });
  } catch (error) {
    const { code, stdout } = error as { code?: string; stdout?: string };
    if (code === "ENOENT") throw new Error(`Couldn't run docqet in ${folder} to read the stability levels. Is it installed, and is that the right folder?`);
    throw new Error(`docqet ${args.join(" ")} failed in ${folder}: ${stdout?.trim() || error}`);
  }
  const { items } = JSON.parse(said) as { items: { ref: string; name: string; detail: string }[] };
  return new Map(
    items.map(({ ref, name, detail }) => {
      const level = KNOWN[detail];
      if (!level) throw new Error(`docqet says ${ref} is at ${detail}, which isn't a level this version of @docqet/react knows.`);
      return [ref, { name, level }];
    }),
  );
}

/* The closest name to a mistyped one, when it's only a few letters off. */
function nearest(ref: string, refs: string[]): string | undefined {
  const [best] = refs.map((r) => ({ r, off: distance(ref, r) })).sort((a, b) => a.off - b.off);
  return best && best.off <= 3 ? best.r : undefined;
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
