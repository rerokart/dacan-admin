// Synchronous module hooks for `pnpm test` (node:test): resolve the "@/..." path alias to src/,
// extensionless relative imports to .ts / .tsx / index.ts, and load .ts files as ES modules
// (Node strips the TypeScript types itself).
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src");
const EXTENSIONS = [".ts", ".tsx", "/index.ts", "/index.tsx"];

const withExtension = (file) => {
  if (existsSync(file) && path.extname(file)) return file;
  for (const ext of EXTENSIONS) {
    if (existsSync(file + ext)) return file + ext;
  }
  return null;
};

export function resolve(specifier, context, nextResolve) {
  let file = null;
  if (specifier.startsWith("@/")) {
    file = withExtension(path.join(SRC, specifier.slice(2)));
  } else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
    file = withExtension(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
  }
  if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
  return nextResolve(specifier, context);
}

export function load(url, context, nextLoad) {
  if (url.endsWith(".ts")) return nextLoad(url, { ...context, format: "module-typescript" });
  return nextLoad(url, context);
}
