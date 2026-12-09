// Helpers for testing the static site without a browser and without changing it:
// pages are read as text, and small pure functions are taken from their inline
// <script> blocks and run in an isolated VM context.
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export const PAGES = [
  "index.html",
  "successful-payment.html",
  "unsuccessful-payment.html",
  "cjenici.html",
  "terms-and-conditions.html",
  "gdpr.html",
  "cookies-policy.html",
];

export function readPage(name) {
  return readFileSync(join(ROOT, name), "utf8");
}

export function fileExists(relativePath) {
  return existsSync(join(ROOT, relativePath));
}

/**
 * Returns the source of `function name(...) { ... }` from the page,
 * matching braces so nested blocks and template literals with ${} are kept.
 */
export function extractFunction(source, name) {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`function ${name} not found`);

  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`function ${name} is not closed`);
}

/** Loads the named functions from a page into a fresh context and returns them. */
export function loadFunctions(page, names) {
  const source = readPage(page);
  const context = vm.createContext({ Intl, Date, Number, String, Math, isNaN, parseFloat });
  vm.runInContext(names.map((n) => extractFunction(source, n)).join("\n"), context);
  return Object.fromEntries(names.map((n) => [n, context[n]]));
}

/** Intl puts a no-break space before "€"; compare amounts with plain spaces. */
export function plain(text) {
  return String(text).replace(/[  ]/g, " ");
}
