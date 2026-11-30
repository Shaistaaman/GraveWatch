// @req 4.6
export function moodFor(score: number): string {
  if (score <= 10) return "peaceful";
  if (score <= 30) return "uneasy";
  if (score <= 60) return "haunted";
  return "cursed";
}
