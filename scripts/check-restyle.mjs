// Guard for the design upgrade: fails when a branch changes anything but class names.
// Usage: node scripts/check-restyle.mjs [base=main]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import ts from "typescript";

const PROTECTED = [
  /^src\/(services|hooks|providers|context|utils|types)\//,
  /^package\.json$/,
  /\.test\.ts$/,
  /^src\/components\/pos\/print\//,
  /^src\/components\/products\/labels\/(LabelPrintSheet|LabelView)\.tsx$/,
  /^src\/components\/products\/barcode\/renderBarcode\.ts$/,
  /^src\/components\/products\/images\/cropExport\.ts$/,
];
export const isProtected = (file) => PROTECTED.some((re) => re.test(file));

const LOCKED = /^(modal|dropdown-toggle|hidden|sr-only|not-sr-only|invisible|opacity-0|pointer-events-none|truncate|uppercase)$|^(overflow|max-h|z)-|^-z-|(^|:)(sm|md|lg|xl|2xl|short|max-[a-z0-9]+):/;
const BARE = new Set("flex grid block inline hidden relative absolute fixed sticky truncate uppercase capitalize border rounded shadow underline italic invisible visible modal table contents grow shrink outline ring".split(" "));
const COMPARE = new Set([ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken]);

// Outside className, a string is a class list only when it clearly reads as one.
function looksLikeClasses(text) {
  const t = text.split(/\s+/).filter(Boolean);
  if (!t.length) return false;
  if (!t.every((x) => /^[!-]?[a-z0-9@*[\]&>_.:/()#%,=+'-]+!?$/.test(x) && !/[.,]$/.test(x))) return false;
  const utility = (x) => BARE.has(x) || /^[!-]?([a-z0-9@*[\]&>_=-]+:)*[a-z]+-[a-z0-9[\]().#%/_-]+!?$/.test(x) || /^([a-z0-9[\]&>-]+:)+[a-z]+$/.test(x);
  return t.filter(utility).length * 2 >= t.length && t.length > 1;
}

// True when this string is data used by logic, not a class list being applied.
function isOperand(node) {
  const p = node.parent;
  if (!p) return false;
  if (ts.isBinaryExpression(p) && COMPARE.has(p.operatorToken.kind)) return true;
  if (ts.isCaseClause(p) || ts.isElementAccessExpression(p) || ts.isLiteralTypeNode(p)) return true;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
  if (ts.isPropertyAssignment(p) && p.name === node) return true;
  if (ts.isCallExpression(p) && ts.isPropertyAccessExpression(p.expression) && /^(includes|startsWith|endsWith|indexOf|has|get)$/.test(p.expression.name.text)) return true;
  return false;
}

const isClassAttr = (n) => ts.isJsxAttribute(n) && /(^c|C)lassName$/.test(n.name.getText());

export function normalise(file, source) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const lines = [];
  const classes = [];
  const walk = (node, depth, inClass) => {
    let text = "";
    if (isClassAttr(node)) {
      const v = node.initializer;
      const plain = v && (ts.isStringLiteral(v) ? v : ts.isJsxExpression(v) && v.expression && (ts.isStringLiteral(v.expression) || ts.isNoSubstitutionTemplateLiteral(v.expression)) ? v.expression : null);
      if (plain) return void classes.push(...plain.text.split(/\s+/).filter(Boolean));
      inClass = true;
    }
    if (ts.isJsxText(node)) {
      const t = node.text.replace(/\s*\n\s*/g, "\n").replace(/^\n|\n$/g, "").replace(/\n/g, " ");
      if (!t) return;
      text = JSON.stringify(t);
    } else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      const literal = ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) ? node : null;
      const blank = !(literal && isOperand(literal)) && (inClass || looksLikeClasses(node.text));
      if (blank) classes.push(...node.text.split(/\s+/).filter(Boolean));
      text = blank ? "CLS" : JSON.stringify(node.text);
    } else if (ts.isIdentifier(node) || ts.isNumericLiteral(node) || ts.isRegularExpressionLiteral(node) || ts.isPrivateIdentifier(node)) {
      text = node.text;
    } else if (ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) {
      text = ts.tokenToString(node.operator);
    } else if (ts.isVariableDeclarationList(node)) {
      text = String(node.flags & (ts.NodeFlags.Const | ts.NodeFlags.Let));
    }
    lines.push(`${" ".repeat(depth)}${ts.SyntaxKind[node.kind]} ${text}`);
    ts.forEachChild(node, (child) => walk(child, depth + 1, inClass));
  };
  walk(sf, 0, false);
  return { lines, classes };
}

function moved(a, b) {
  const left = [...a];
  const added = [];
  for (const x of b) {
    const i = left.indexOf(x);
    if (i === -1) added.push(x);
    else left.splice(i, 1);
  }
  return { added: added.filter((x) => LOCKED.test(x)).sort(), removed: left.filter((x) => LOCKED.test(x)).sort() };
}

export function compare(file, before, after) {
  const a = normalise(file, before);
  const b = normalise(file, after);
  let diff = null;
  const n = Math.max(a.lines.length, b.lines.length);
  for (let i = 0; i < n; i++) {
    if (a.lines[i] === b.lines[i]) continue;
    const show = (l) => l.slice(Math.max(0, i - 3), i + 4).join("\n");
    diff = `--- before\n${show(a.lines)}\n+++ after\n${show(b.lines)}`;
    break;
  }
  const hash = createHash("sha1").update(JSON.stringify([b.lines, moved(a.classes, b.classes)])).digest("hex").slice(0, 12);
  return { diff, tokens: moved(a.classes, b.classes), hash };
}

function main(base) {
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 26 });
  const allowFile = "scripts/restyle-allow.json";
  const allow = existsSync(allowFile) ? JSON.parse(readFileSync(allowFile, "utf8")) : [];
  const changed = [
    ...git("diff", "--name-status", "--no-renames", base).split("\n").filter(Boolean).map((l) => l.split("\t")),
    ...git("ls-files", "--others", "--exclude-standard").split("\n").filter(Boolean).map((f) => ["A", f]),
  ];
  let failed = 0;
  const fail = (msg) => { failed++; console.log(msg); };
  let checked = 0;
  for (const [status, file] of changed) {
    if (isProtected(file)) { fail(`PROTECTED ${file}`); continue; }
    if (!file.startsWith("src/")) continue;
    if (!/\.tsx?$/.test(file)) { console.log(`READ BY HAND ${file}`); continue; }
    if (status !== "M") { fail(`${status === "A" ? "NEW" : "DELETED"} FILE ${file}`); continue; }
    checked++;
    const r = compare(file, git("show", `${base}:${file}`), readFileSync(file, "utf8"));
    const locked = r.tokens.added.length || r.tokens.removed.length;
    if (!r.diff && !locked) continue;
    const ok = allow.find((x) => x.file === file && x.hash === r.hash);
    if (ok) { console.log(`ALLOWED ${file}: ${ok.reason}`); continue; }
    fail(`CHANGED ${file} (hash ${r.hash})${locked ? `\n  classes added: ${r.tokens.added.join(" ") || "-"}\n  classes removed: ${r.tokens.removed.join(" ") || "-"}` : ""}${r.diff ? `\n${r.diff}` : ""}`);
  }
  console.log(failed ? `\n${failed} problem(s)` : `OK: ${checked} source file(s) differ in class names only`);
  process.exitCode = failed ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv[2] ?? "main");
