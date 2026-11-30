import { promises as fs } from "node:fs";
import path from "node:path";
import { analyzeFiles } from "./analyze.js";
import { CODE_EXTENSIONS, MAX_FILE_BYTES, extensionOf, isIgnoredDir } from "./scanner.js";
import type { Report, ScanOptions } from "./types.js";

async function readConfigIgnore(root: string): Promise<string[]> {
  try {
    const config = JSON.parse(await fs.readFile(path.join(root, ".gravewatch.json"), "utf8"));
    return Array.isArray(config.ignore) ? config.ignore : [];
  } catch {
    return [];
  }
}

async function* walk(root: string, dir: string, extraIgnore: string[]): AsyncGenerator<string> {
  let entries: import("node:fs").Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    const relative = path.relative(root, full).split(path.sep).join("/");
    if (entry.isDirectory()) {
      if (!isIgnoredDir(relative, entry.name, extraIgnore)) yield* walk(root, full, extraIgnore);
    } else if (entry.isFile() && CODE_EXTENSIONS.has(extensionOf(entry.name))) {
      yield full;
    }
  }
}

// @req 7.1
/** Read specs, config and code from a folder into memory. Read-only. */
export async function readRepository(
  root: string,
  specsDir = ".kiro/specs",
  extraIgnore: string[] = [],
): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  const ignore = [...(await readConfigIgnore(root)), ...extraIgnore];

  for await (const file of walk(root, root, ignore)) {
    const stat = await fs.stat(file);
    if (stat.size > MAX_FILE_BYTES) continue;
    files.set(path.relative(root, file).split(path.sep).join("/"), await fs.readFile(file, "utf8"));
  }

  try {
    files.set(".gravewatch.json", await fs.readFile(path.join(root, ".gravewatch.json"), "utf8"));
  } catch {
    // The config file is optional.
  }

  const specsRoot = path.resolve(root, specsDir);
  let specFolders: import("node:fs").Dirent[] = [];
  try {
    specFolders = (await fs.readdir(specsRoot, { withFileTypes: true })).filter((e) => e.isDirectory());
  } catch {
    // No specs folder: analyzeFiles reports it as a warning.
  }
  const base = specsDir.replace(/\/+$/, "");
  for (const folder of specFolders) {
    for (const name of ["requirements.md", "design.md", "tasks.md"]) {
      try {
        files.set(`${base}/${folder.name}/${name}`, await fs.readFile(path.join(specsRoot, folder.name, name), "utf8"));
      } catch {
        // Missing files are fine here. A missing requirements.md is reported by the analysis.
      }
    }
  }
  return files;
}

/** Scan a folder on disk. Used by the CLI and the MCP server. */
export async function scanRepository(options: ScanOptions): Promise<Report> {
  const root = path.resolve(options.root);
  const files = await readRepository(root, options.specsDir, options.ignore);
  return analyzeFiles(files, {
    root,
    specsDir: options.specsDir,
    threshold: options.threshold,
    ignore: options.ignore,
  });
}
