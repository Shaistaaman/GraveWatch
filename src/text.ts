const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "by",
  "is",
  "are",
  "be",
  "it",
  "its",
  "as",
  "at",
  "from",
  "that",
  "this",
  "these",
  "those",
  "any",
  "each",
  "every",
  "all",
  "so",
  "can",
  "will",
  "has",
  "have",
  "had",
  "not",
  "no",
  "per",
  // EARS keywords and filler
  "when",
  "then",
  "shall",
  "should",
  "must",
  "if",
  "where",
  "while",
  "system",
  "user",
  "application",
  "app",
  "ensure",
  "allow",
  "able",
  "want",
  "so",
  "that",
  "i",
  "my",
  "acceptance",
  "criteria",
  "requirement",
  "story",
  "developer",
  "given",
  "which",
]);

/** Cheap suffix stripping so "parses" and "parse" and "parsed" match. */
export function stem(word: string): string {
  let w = word;
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ied")) w = w.slice(0, -3) + "y";
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
  else if (w.length > 3 && w.endsWith("es") && /(s|x|z|ch|sh)es$/.test(w))
    w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss"))
    w = w.slice(0, -1);
  if (w.length > 4 && w.endsWith("e")) w = w.slice(0, -1);
  return w;
}

/** Split camelCase, snake_case, kebab-case and prose into lowercase words. */
export function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

// @req 3.2
/** Meaningful stemmed keywords, without duplicates. */
export function keywords(input: string): string[] {
  const seen = new Set<string>();
  for (const word of splitWords(input)) {
    if (word.length < 3 || /^\d+$/.test(word)) continue;
    const stemmed = stem(word);
    if (STOPWORDS.has(word) || STOPWORDS.has(stemmed)) continue;
    seen.add(stemmed);
  }
  return [...seen];
}

// @req 3.1
/** Pull requirement ids out of tag comments, in the code form or the tasks.md form. */
export function extractRequirementTags(text: string): string[] {
  const ids = new Set<string>();
  const tagPattern =
    /(?:@req(?:uirements?)?|requirements?\s*:|validates\s*:?\s*requirements?)\s*:?\s*([0-9][0-9., ]*[0-9]|[0-9])/gi;
  for (const match of text.matchAll(tagPattern)) {
    for (const id of match[1].split(/[,\s]+/)) {
      if (/^\d+(\.\d+)?$/.test(id)) ids.add(id);
    }
  }
  return [...ids];
}
