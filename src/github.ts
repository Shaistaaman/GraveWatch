import { CODE_EXTENSIONS, extensionOf, isIgnoredPath } from "./scanner.js";

export const MAX_FILES = 300;
export const MAX_FILE_CHARS = 200 * 1024;
const CONCURRENCY = 8;
const SPEC_FILE = /^\.kiro\/specs\/[^/]+\/(requirements|design|tasks)\.md$/;

export interface RepoRef {
  owner: string;
  repo: string;
  ref?: string;
}

export type GitHubErrorKind = "bad-url" | "not-found" | "rate-limit" | "bad-token" | "no-specs" | "network" | "other";

export class GitHubError extends Error {
  constructor(
    readonly kind: GitHubErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "GitHubError";
  }
}

export interface FetchedRepository {
  /** `owner/repo` */
  name: string;
  files: Map<string, string>;
  warnings: string[];
}

export interface FetchOptions {
  /** Used only for requests to GitHub. Never stored. */
  token?: string;
  onProgress?: (done: number, total: number) => void;
  fetchImpl?: typeof fetch;
}

/** Accepts https://github.com/owner/repo, github.com/owner/repo, owner/repo, and /tree/<branch> links. */
export function parseRepoUrl(input: string): RepoRef | undefined {
  const cleaned = input.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  const withoutHost = cleaned.replace(/^github\.com\//i, "");
  if (withoutHost === cleaned && /^[^/]+\.[^/]+\//.test(cleaned)) return undefined; // some other host
  const parts = withoutHost.replace(/[?#].*$/, "").split("/").filter(Boolean);
  if (parts.length < 2) return undefined;
  const [owner, rawRepo, kind, branch] = parts;
  const repo = rawRepo.replace(/\.git$/i, "");
  if (!/^[A-Za-z0-9-]+$/.test(owner) || !/^[A-Za-z0-9._-]+$/.test(repo)) return undefined;
  return { owner, repo, ref: kind === "tree" && branch ? branch : undefined };
}

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

// @req 8.4
function githubHeaders(token: string | undefined, accept: string): Record<string, string> {
  const headers: Record<string, string> = { Accept: accept };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

// @req 8.3
/** Turn a failed GitHub response into a message that says what to do next. */
function explainFailure(response: Response, hasToken: boolean): GitHubError {
  const remaining = response.headers.get("x-ratelimit-remaining");
  if ((response.status === 403 || response.status === 429) && remaining === "0") {
    const reset = Number(response.headers.get("x-ratelimit-reset"));
    const when = reset ? ` It resets around ${new Date(reset * 1000).toLocaleTimeString()}.` : "";
    return new GitHubError(
      "rate-limit",
      `GitHub's request limit was reached.${when} Add a GitHub token below to continue now.`,
    );
  }
  if (response.status === 401) {
    return new GitHubError("bad-token", "GitHub rejected that token. Check it, or clear the field and try a public repo.");
  }
  if (response.status === 404) {
    return new GitHubError(
      "not-found",
      hasToken
        ? "That repository or branch was not found. Check the URL, and that your token can read it."
        : "That repository was not found. If it is private, add a GitHub token below.",
    );
  }
  return new GitHubError("other", `GitHub answered with status ${response.status}. Try again in a moment.`);
}

interface TreeEntry {
  path: string;
  type: string;
  size?: number;
}

// @req 8.5
/** Pick the spec files plus as many code files as the limits allow, and say what was left out. */
export function selectFiles(entries: TreeEntry[]): { paths: string[]; warnings: string[] } {
  const warnings: string[] = [];
  const blobs = entries.filter((entry) => entry.type === "blob");

  const specPaths = blobs.filter((entry) => SPEC_FILE.test(entry.path)).map((entry) => entry.path);
  const configPaths = blobs.filter((entry) => entry.path === ".gravewatch.json").map((entry) => entry.path);

  const code = blobs.filter(
    (entry) => CODE_EXTENSIONS.has(extensionOf(entry.path)) && !isIgnoredPath(entry.path),
  );
  const oversized = code.filter((entry) => (entry.size ?? 0) > MAX_FILE_CHARS);
  const usable = code
    .filter((entry) => (entry.size ?? 0) <= MAX_FILE_CHARS)
    .map((entry) => entry.path)
    .sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));

  if (oversized.length > 0) {
    warnings.push(`Skipped ${oversized.length} file${oversized.length === 1 ? "" : "s"} over ${MAX_FILE_CHARS / 1024} KB.`);
  }
  const budget = Math.max(0, MAX_FILES - specPaths.length - configPaths.length);
  if (usable.length > budget) {
    warnings.push(
      `Scanned ${budget} of ${usable.length} code files. The rest were skipped, so some requirements may look like ghosts.`,
    );
  }
  return { paths: [...specPaths, ...configPaths, ...usable.slice(0, budget)], warnings };
}

// @req 8.1
/** Fetch a repository's specs and code from GitHub into memory. */
export async function fetchRepository(ref: RepoRef, options: FetchOptions = {}): Promise<FetchedRepository> {
  const doFetch = options.fetchImpl ?? fetch;
  const { owner, repo } = ref;
  const name = `${owner}/${repo}`;
  const warnings: string[] = [];

  const request = async (url: string, accept: string): Promise<Response> => {
    try {
      return await doFetch(url, { headers: githubHeaders(options.token, accept) });
    } catch {
      throw new GitHubError("network", "Could not reach GitHub. Check your connection and try again.");
    }
  };

  const treeUrl = `https://api.github.com/repos/${owner}/${repo}/git/trees/${encodeURIComponent(ref.ref ?? "HEAD")}?recursive=1`;
  const treeResponse = await request(treeUrl, "application/vnd.github+json");
  if (!treeResponse.ok) throw explainFailure(treeResponse, Boolean(options.token));
  const tree = (await treeResponse.json()) as { tree: TreeEntry[]; truncated?: boolean };
  if (tree.truncated) warnings.push("GitHub returned only part of this repository's file list because it is very large.");

  const { paths, warnings: selectionWarnings } = selectFiles(tree.tree);
  warnings.push(...selectionWarnings);
  if (!paths.some((path) => SPEC_FILE.test(path))) {
    throw new GitHubError(
      "no-specs",
      `${name} has no .kiro/specs folder, so there is nothing to compare the code against. Try a repo built with Kiro specs, or the sample project.`,
    );
  }

  const fileUrl = (path: string) =>
    options.token
      ? `https://api.github.com/repos/${owner}/${repo}/contents/${encodePath(path)}${ref.ref ? `?ref=${encodeURIComponent(ref.ref)}` : ""}`
      : `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(ref.ref ?? "HEAD")}/${encodePath(path)}`;

  const files = new Map<string, string>();
  let next = 0;
  let done = 0;
  let failed = 0;
  const worker = async () => {
    while (next < paths.length) {
      const path = paths[next++];
      const response = await request(fileUrl(path), "application/vnd.github.raw+json");
      if (response.ok) files.set(path, await response.text());
      else if (response.status === 403 || response.status === 429) throw explainFailure(response, Boolean(options.token));
      else failed += 1;
      options.onProgress?.(++done, paths.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, paths.length) }, worker));

  if (failed > 0) warnings.push(`${failed} file${failed === 1 ? "" : "s"} could not be downloaded and were skipped.`);
  return { name, files, warnings };
}
