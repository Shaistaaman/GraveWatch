import { CODE_EXTENSIONS, extensionOf, isIgnoredPath, isTestFile } from "./scanner.js";
import { expandRefs } from "./specs.js";
import { keywords } from "./text.js";
import type { CodeSymbol, Criterion, Link, Spec, TestCase } from "./types.js";

export const DEFAULT_THRESHOLD = 0.5;

interface Scorable {
  tokens: string[];
  tags: string[];
}

export interface SpecLinks {
  /** criterion id -> links */
  code: Map<string, Link[]>;
  tests: Map<string, Link[]>;
}

export interface MatchOutcome {
  perSpec: Map<string, SpecLinks>;
  linkedSymbols: Set<CodeSymbol>;
  linkedTests: Set<TestCase>;
  /** Closest criterion for items that fell below the threshold. */
  bestGuess: Map<
    CodeSymbol | TestCase,
    { criterionId: string; confidence: number }
  >;
}

// @req 3.1
function tagMatches(tag: string, criterion: Criterion): boolean {
  return tag === criterion.id || tag === criterion.requirementId;
}

/** Weight each keyword by how rare it is across the spec's criteria. */
function buildWeights(criteria: Criterion[]): Map<string, number> {
  const documentFrequency = new Map<string, number>();
  for (const criterion of criteria) {
    for (const word of new Set(keywords(criterion.text))) {
      documentFrequency.set(word, (documentFrequency.get(word) ?? 0) + 1);
    }
  }
  const weights = new Map<string, number>();
  for (const [word, count] of documentFrequency) {
    weights.set(word, Math.log(1 + criteria.length / count));
  }
  return weights;
}

// @req 3.2
/** Confidence that an item implements a criterion, from 0 to 1. */
export function scoreItem(
  criterionWords: string[],
  weights: Map<string, number>,
  itemTokens: string[],
): number {
  if (criterionWords.length === 0) return 0;
  const item = new Set(itemTokens);
  const matched = criterionWords.filter((word) => item.has(word));
  if (matched.length < Math.min(2, criterionWords.length)) return 0;

  // The most distinctive words carry the meaning ("email", "receipt"), so an
  // item must cover at least half of them. Sharing only generic words is not enough.
  const byWeight = [...criterionWords].sort(
    (a, b) =>
      (weights.get(b) ?? 0) - (weights.get(a) ?? 0) || a.localeCompare(b),
  );
  const distinctive = byWeight.slice(0, 3);
  const distinctiveHits = distinctive.filter((word) => item.has(word)).length;
  if (distinctiveHits < Math.ceil(distinctive.length / 2)) return 0;

  const matchedWeight = matched.reduce(
    (sum, word) => sum + (weights.get(word) ?? 0),
    0,
  );
  const denominator = byWeight
    .slice(0, 4)
    .reduce((sum, word) => sum + (weights.get(word) ?? 0), 0);
  return denominator === 0 ? 0 : Math.min(1, matchedWeight / denominator);
}

// @req 3.2, 3.3
/** Link code symbols and tests to the acceptance criteria they implement. */
export function linkSpecs(
  specs: Spec[],
  symbols: CodeSymbol[],
  tests: TestCase[],
  threshold = DEFAULT_THRESHOLD,
): MatchOutcome {
  const outcome: MatchOutcome = {
    perSpec: new Map(),
    linkedSymbols: new Set(),
    linkedTests: new Set(),
    bestGuess: new Map(),
  };
  const implementable = symbols.filter((symbol) => symbol.kind !== "type");

  for (const spec of specs) {
    const links: SpecLinks = { code: new Map(), tests: new Map() };
    const weights = buildWeights(spec.criteria);

    for (const criterion of spec.criteria) {
      const criterionWords = keywords(criterion.text);
      const codeLinks: Link[] = [];
      const testLinks: Link[] = [];

      const consider = (
        item: (CodeSymbol | TestCase) & Scorable,
        type: Link["type"],
        name: string,
        into: Link[],
      ) => {
        const tagged = item.tags.some((tag) => tagMatches(tag, criterion));
        const confidence = tagged
          ? 1
          : scoreItem(criterionWords, weights, item.tokens);
        if (confidence >= threshold) {
          into.push({
            type,
            name,
            file: item.file,
            line: item.line,
            confidence,
            tagged,
          });
          if (type === "symbol") outcome.linkedSymbols.add(item as CodeSymbol);
          else outcome.linkedTests.add(item as TestCase);
        } else if (confidence > 0) {
          const best = outcome.bestGuess.get(item);
          if (!best || confidence > best.confidence) {
            outcome.bestGuess.set(item, {
              criterionId: criterion.id,
              confidence,
            });
          }
        }
      };

      for (const symbol of implementable)
        consider(symbol, "symbol", symbol.name, codeLinks);
      for (const test of tests) consider(test, "test", test.title, testLinks);

      codeLinks.sort((a, b) => b.confidence - a.confidence);
      testLinks.sort((a, b) => b.confidence - a.confidence);
      links.code.set(criterion.id, codeLinks);
      links.tests.set(criterion.id, testLinks);
    }
    outcome.perSpec.set(spec.name, links);
  }
  return outcome;
}

const FILE_MENTION = /[\w@./-]+\.(?:tsx?|jsx?|mjs|cjs|py)\b/g;

// @req 3.4
/** Files a task names that exist in the repo count as evidence for the task's requirements. */
export function linkTaskFiles(spec: Spec, filePaths: string[]): SpecLinks {
  const links: SpecLinks = { code: new Map(), tests: new Map() };
  const codeFiles = filePaths
    .filter((file) => CODE_EXTENSIONS.has(extensionOf(file)) && !isIgnoredPath(file))
    .sort();

  for (const task of spec.tasks) {
    const mentions = task.title.match(FILE_MENTION) ?? [];
    const resolved = new Set<string>();
    for (const mention of mentions) {
      const clean = mention.replace(/^\.?\//, "");
      const exact = codeFiles.find((file) => file === clean);
      const byName = codeFiles.find((file) => file.endsWith(`/${clean}`));
      const hit = exact ?? byName;
      if (hit) resolved.add(hit);
    }
    for (const file of resolved) {
      const isTest = isTestFile(file);
      const link: Link = {
        type: isTest ? "test" : "symbol",
        name: `${file} (named by task ${task.id})`,
        file,
        line: 1,
        confidence: 0.8,
        tagged: false,
      };
      for (const id of expandRefs(spec, task.requirementRefs)) {
        const target = isTest ? links.tests : links.code;
        const existing = target.get(id) ?? [];
        if (!existing.some((item) => item.file === file)) existing.push(link);
        target.set(id, existing);
      }
    }
  }
  return links;
}
