import { DEFAULT_THRESHOLD, linkSpecs, linkTaskFiles } from "./matcher.js";
import { scanFiles } from "./scanner.js";
import { expandRefs, specsFromFiles } from "./specs.js";
import type {
  CriterionResult,
  Link,
  LyingTask,
  Report,
  Spec,
  SpecResult,
  ZombieSymbol,
} from "./types.js";

interface Config {
  specsDir?: string;
  threshold?: number;
  ignore?: string[];
}

/** Read the optional `.gravewatch.json` from the file map. */
function loadConfig(files: ReadonlyMap<string, string>): Config {
  try {
    return JSON.parse(files.get(".gravewatch.json") ?? "{}") as Config;
  } catch {
    return {};
  }
}

export interface AnalyzeOptions {
  /** Label shown in the report: a folder path or a repository name. */
  root?: string;
  specsDir?: string;
  threshold?: number;
  ignore?: string[];
  /** Warnings to include, such as files an adapter had to skip. */
  warnings?: string[];
}

// @req 4.6
/** 0 = every criterion is alive, 100 = every criterion is a ghost. */
export function hauntingFromCounts(
  alive: number,
  unburied: number,
  total: number,
): number {
  if (total === 0) return 0;
  const health = (alive + 0.5 * unburied) / total;
  return Math.round((1 - health) * 100);
}

// @req 8.2
/** Scan a repository held in memory. Pure: no disk, no network. */
export function analyzeFiles(files: ReadonlyMap<string, string>, options: AnalyzeOptions = {}): Report {
  const config = loadConfig(files);
  const threshold = options.threshold ?? config.threshold ?? DEFAULT_THRESHOLD;
  const ignore = [...(config.ignore ?? []), ...(options.ignore ?? [])];

  const { specs, warnings: specWarnings } = specsFromFiles(files, options.specsDir ?? config.specsDir);
  const warnings = [...(options.warnings ?? []), ...specWarnings];
  const code = scanFiles(files, ignore);
  const outcome = linkSpecs(specs, code.symbols, code.tests, threshold);
  const filePaths = [...files.keys()];
  const taskLinkedFiles = new Set<string>();

  const specResults: SpecResult[] = specs.map((spec) => {
    const links = outcome.perSpec.get(spec.name)!;
    const taskLinks = linkTaskFiles(spec, filePaths);
    const merge = (own: Link[], fromTasks: Link[]): Link[] => {
      const seen = new Set(own.map((link) => link.file));
      const extra = fromTasks.filter((link) => !seen.has(link.file));
      extra.forEach((link) => taskLinkedFiles.add(link.file));
      return [...own, ...extra];
    };
    const criteria: CriterionResult[] = spec.criteria.map((criterion) => {
      const codeLinks = merge(links.code.get(criterion.id) ?? [], taskLinks.code.get(criterion.id) ?? []);
      const testLinks = merge(links.tests.get(criterion.id) ?? [], taskLinks.tests.get(criterion.id) ?? []);
      // @req 4.1, 4.2
      const status =
        codeLinks.length === 0
          ? "ghost"
          : testLinks.length === 0
            ? "unburied"
            : "alive";
      return { criterion, status, codeLinks, testLinks };
    });

    const ghostIds = new Set(
      criteria.filter((c) => c.status === "ghost").map((c) => c.criterion.id),
    );
    // @req 4.3
    const lyingTasks: LyingTask[] = [];
    for (const task of spec.tasks) {
      if (!task.done) continue;
      const ghosts = expandRefs(spec, task.requirementRefs).filter((id) =>
        ghostIds.has(id),
      );
      if (ghosts.length > 0)
        lyingTasks.push({ task, specName: spec.name, ghostCriteria: ghosts });
    }

    const alive = criteria.filter((c) => c.status === "alive").length;
    const unburied = criteria.filter((c) => c.status === "unburied").length;
    return {
      spec,
      criteria,
      lyingTasks,
      hauntingScore: hauntingFromCounts(alive, unburied, criteria.length),
    };
  });

  // Zombie code: exported symbols in files where nothing links to a requirement.
  const explainedFiles = new Set([
    ...[...outcome.linkedSymbols].map((symbol) => symbol.file),
    ...taskLinkedFiles,
  ]);
  const implementable = code.symbols.filter(
    (symbol) => symbol.kind !== "type" && symbol.exported,
  );
  // @req 4.4
  const zombies: ZombieSymbol[] = implementable
    .filter(
      (symbol) =>
        !outcome.linkedSymbols.has(symbol) && !explainedFiles.has(symbol.file),
    )
    .map((symbol) => ({ symbol, bestGuess: outcome.bestGuess.get(symbol) }));

  // @req 4.5
  const restlessTests = code.tests
    .filter((test) => !outcome.linkedTests.has(test) && !taskLinkedFiles.has(test.file))
    .map((test) => ({ test }));

  const all = specResults.flatMap((result) => result.criteria);
  const alive = all.filter((c) => c.status === "alive").length;
  const unburied = all.filter((c) => c.status === "unburied").length;
  const ghost = all.filter((c) => c.status === "ghost").length;

  const criteriaHaunting = hauntingFromCounts(alive, unburied, all.length);
  const zombieShare =
    implementable.length === 0 ? 0 : zombies.length / implementable.length;
  const hauntingScore = Math.round(
    0.85 * criteriaHaunting + 0.15 * zombieShare * 100,
  );

  if (specs.length === 0)
    warnings.push("No specs found, so there is nothing to check yet.");

  return {
    root: options.root ?? "",
    generatedAt: new Date().toISOString(),
    threshold,
    hauntingScore,
    totals: {
      criteria: all.length,
      alive,
      ghost,
      unburied,
      zombies: zombies.length,
      restlessTests: restlessTests.length,
      lyingTasks: specResults.reduce(
        (sum, result) => sum + result.lyingTasks.length,
        0,
      ),
    },
    specs: specResults,
    zombies,
    restlessTests,
    warnings,
  };
}
