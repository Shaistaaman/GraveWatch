import { extractRequirementTags, keywords } from "./text.js";
import type { CodeSymbol, TestCase } from "./types.js";

export const DEFAULT_IGNORED_DIRS = new Set([
  "node_modules",
  "dist",
  "build",
  "out",
  "coverage",
  "reports",
  "target",
  "vendor",
  "venv",
  "env",
  "__pycache__",
  "site-packages",
]);
export const CODE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".py",
]);
export const MAX_FILE_BYTES = 512 * 1024;

export interface ScanResult {
  symbols: CodeSymbol[];
  tests: TestCase[];
  filesScanned: number;
}

// @req 2.1
export function isTestFile(relativePath: string): boolean {
  const normalized = relativePath.split("\\").join("/");
  const base = baseName(normalized);
  return (
    /\.(test|spec)\.[cm]?[jt]sx?$/.test(base) ||
    /^test_.*\.py$/.test(base) ||
    /_test\.py$/.test(base) ||
    /(^|\/)__tests__\//.test(normalized) ||
    /(^|\/)tests?\//.test(normalized)
  );
}

function baseName(relativePath: string): string {
  return relativePath.slice(relativePath.lastIndexOf("/") + 1);
}

export function extensionOf(relativePath: string): string {
  const base = baseName(relativePath);
  const dot = base.lastIndexOf(".");
  return dot <= 0 ? "" : base.slice(dot);
}

function matchesExtraIgnore(normalized: string, name: string, extraIgnore: string[]): boolean {
  return extraIgnore.some((entry) => {
    const clean = entry.replace(/\/\*\*$/, "").replace(/\/$/, "");
    return normalized === clean || normalized.startsWith(`${clean}/`) || name === clean;
  });
}

// @req 2.1
/** True for hidden, dependency, build and report folders, and anything the user ignores. */
export function isIgnoredDir(relativePath: string, name: string, extraIgnore: string[] = []): boolean {
  if (name.startsWith(".")) return true;
  if (DEFAULT_IGNORED_DIRS.has(name)) return true;
  return matchesExtraIgnore(relativePath.split("\\").join("/"), name, extraIgnore);
}

/** True when a file sits inside an ignored folder or is itself hidden. */
export function isIgnoredPath(relativePath: string, extraIgnore: string[] = []): boolean {
  const segments = relativePath.split("/");
  let walked = "";
  for (let i = 0; i < segments.length; i++) {
    walked = walked ? `${walked}/${segments[i]}` : segments[i];
    const isFile = i === segments.length - 1;
    if (isFile) {
      if (segments[i].startsWith(".")) return true;
      if (matchesExtraIgnore(walked, segments[i], extraIgnore)) return true;
    } else if (isIgnoredDir(walked, segments[i], extraIgnore)) {
      return true;
    }
  }
  return false;
}

/** Contiguous comment lines directly above a line (0-based index). */
function commentAbove(lines: string[], index: number): string {
  const collected: string[] = [];
  for (let i = index - 1; i >= 0 && collected.length < 8; i--) {
    const trimmed = lines[i].trim();
    if (!/^(\/\/|\/\*|\*|#)/.test(trimmed)) break;
    collected.unshift(trimmed.replace(/^(\/\/+|\/\*+|\*+\/?|#+)\s?/, ""));
  }
  return collected.join(" ");
}

const TS_EXPORT =
  /^export\s+(?:default\s+)?(?:declare\s+)?(async\s+function\*?|function\*?|abstract\s+class|class|const|let|var|interface|type|enum)\s+([A-Za-z_$][\w$]*)/;
const TS_LOCAL_DECLARATION =
  /^(?:async\s+)?(function\*?|class)\s+([A-Za-z_$][\w$]*)/;
const TS_LOCAL_ARROW =
  /^const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:\(|function\b|[A-Za-z_$][\w$]*\s*=>)/;
const PY_DEF = /^(async\s+def|def|class)\s+([A-Za-z][\w]*)/;

function kindOf(keyword: string): CodeSymbol["kind"] {
  if (keyword.includes("function") || keyword.includes("def"))
    return "function";
  if (keyword.includes("class")) return "class";
  if (keyword === "const" || keyword === "let" || keyword === "var")
    return "const";
  if (keyword === "interface" || keyword === "type" || keyword === "enum")
    return "type";
  return "other";
}

// @req 2.2
function extractSymbols(relativePath: string, text: string): CodeSymbol[] {
  const lines = text.split(/\r?\n/);
  const isPython = relativePath.endsWith(".py");
  const baseWithExt = baseName(relativePath);
  const pathWords = baseWithExt.slice(0, baseWithExt.length - extensionOf(relativePath).length);
  const symbols: CodeSymbol[] = [];

  lines.forEach((line, index) => {
    let name: string | undefined;
    let kind: CodeSymbol["kind"] = "other";
    let exported = true;
    if (isPython) {
      const match = line.match(PY_DEF);
      if (match && !match[2].startsWith("_")) {
        name = match[2];
        kind = kindOf(match[1]);
      }
    } else {
      const match = line.match(TS_EXPORT);
      const local = line.match(TS_LOCAL_DECLARATION);
      const arrow = line.match(TS_LOCAL_ARROW);
      if (match) {
        name = match[2];
        kind = kindOf(match[1].replace(/\s+/g, " "));
      } else if (local) {
        name = local[2];
        kind = kindOf(local[1]);
        exported = false;
      } else if (arrow) {
        name = arrow[1];
        kind = "function";
        exported = false;
      }
    }
    if (!name) return;
    const comment = commentAbove(lines, index);
    symbols.push({
      name,
      kind,
      file: relativePath,
      line: index + 1,
      exported,
      tokens: keywords(`${name} ${comment} ${pathWords}`),
      tags: extractRequirementTags(`${comment} ${line}`),
    });
  });
  return [...symbols, ...extractTagAnchors(relativePath, lines, symbols)];
}

const COMMENT_LINE = /^\s*(\/\/|\/\*|\*|#)/;

/**
 * A requirement tag above code that is not an exported symbol (an entry point,
 * a private helper, a block inside a function) still counts as evidence.
 */
function extractTagAnchors(
  relativePath: string,
  lines: string[],
  symbols: CodeSymbol[],
): CodeSymbol[] {
  const taken = new Set(symbols.map((symbol) => symbol.line));
  const anchors: CodeSymbol[] = [];
  let index = 0;
  while (index < lines.length) {
    if (!COMMENT_LINE.test(lines[index])) {
      index += 1;
      continue;
    }
    const start = index;
    while (index < lines.length && COMMENT_LINE.test(lines[index])) index += 1;
    while (index < lines.length && lines[index].trim() === "") index += 1;
    const tags = extractRequirementTags(lines.slice(start, index).join(" "));
    if (tags.length === 0 || index >= lines.length || taken.has(index + 1))
      continue;

    const code = lines[index].trim();
    const declared = code.match(
      /(?:function\*?|class|const|let|var|def)\s+([A-Za-z_$][\w$]*)/,
    );
    anchors.push({
      name: declared
        ? declared[1]
        : code.length > 60
          ? `${code.slice(0, 59)}…`
          : code,
      kind: "other",
      file: relativePath,
      line: index + 1,
      exported: false,
      tokens: [],
      tags,
    });
  }
  return anchors;
}

const JS_TEST = /\b(?:it|test)(?:\.(?:only|skip|each))?\s*\(\s*(["'`])(.+?)\1/;
const PY_TEST = /^\s*(?:async\s+)?def\s+(test_\w+)/;

// @req 2.3
function extractTests(relativePath: string, text: string): TestCase[] {
  const lines = text.split(/\r?\n/);
  const tests: TestCase[] = [];
  lines.forEach((line, index) => {
    const js = line.match(JS_TEST);
    const py = line.match(PY_TEST);
    const title = js
      ? js[2]
      : py
        ? py[1].replace(/^test_/, "").replace(/_/g, " ")
        : undefined;
    if (!title) return;
    const comment = commentAbove(lines, index);
    tests.push({
      title,
      file: relativePath,
      line: index + 1,
      tokens: keywords(`${title} ${comment}`),
      tags: extractRequirementTags(`${comment} ${line}`),
    });
  });
  return tests;
}

// @req 2.1
/** Scan source and test files held in memory. Nothing is read from disk here. */
export function scanFiles(files: ReadonlyMap<string, string>, extraIgnore: string[] = []): ScanResult {
  const result: ScanResult = { symbols: [], tests: [], filesScanned: 0 };
  for (const relative of [...files.keys()].sort()) {
    if (!CODE_EXTENSIONS.has(extensionOf(relative))) continue;
    if (isIgnoredPath(relative, extraIgnore)) continue;
    const text = files.get(relative)!;
    if (text.length > MAX_FILE_BYTES) continue;
    result.filesScanned += 1;
    if (isTestFile(relative)) result.tests.push(...extractTests(relative, text));
    else result.symbols.push(...extractSymbols(relative, text));
  }
  return result;
}
