import { moodFor } from "./mood.js";
import type { Report } from "./types.js";

const useColor =
  typeof process !== "undefined" && !process.env.NO_COLOR && Boolean(process.stdout?.isTTY);
const paint = (code: number, text: string) =>
  useColor ? `\x1b[${code}m${text}\x1b[0m` : text;
const purple = (text: string) => paint(35, text);
const green = (text: string) => paint(32, text);
const yellow = (text: string) => paint(33, text);
const red = (text: string) => paint(31, text);
const dim = (text: string) => paint(2, text);
const bold = (text: string) => paint(1, text);

function clip(text: string, max = 88): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function scoreColor(score: number, text: string): string {
  if (score <= 10) return green(text);
  if (score <= 30) return yellow(text);
  return red(text);
}

// @req 5.1
/** Printable summary of the haunting score and findings. */
export function renderText(report: Report, limit = 12): string {
  const out: string[] = [];
  const { totals } = report;

  out.push("");
  out.push(
    `${purple("GraveWatch")} ${dim("•")} haunting score ${scoreColor(report.hauntingScore, bold(`${report.hauntingScore}/100`))} ${dim(`(${moodFor(report.hauntingScore)})`)}`,
  );
  out.push(
    dim(
      `${totals.criteria} criteria: ${totals.alive} alive, ${totals.unburied} unburied, ${totals.ghost} ghost. ` +
        `${totals.zombies} zombie symbols, ${totals.restlessTests} restless tests, ${totals.lyingTasks} lying tasks.`,
    ),
  );

  for (const result of report.specs) {
    out.push("");
    out.push(
      `${bold(result.spec.name)} ${dim("•")} ${scoreColor(result.hauntingScore, `${result.hauntingScore}/100`)}`,
    );
    const ghosts = result.criteria.filter((c) => c.status === "ghost");
    const unburied = result.criteria.filter((c) => c.status === "unburied");
    for (const item of ghosts.slice(0, limit)) {
      out.push(
        `  ${red("ghost")}    ${item.criterion.id.padEnd(5)} ${clip(item.criterion.text)}`,
      );
    }
    if (ghosts.length > limit)
      out.push(dim(`  ...and ${ghosts.length - limit} more ghosts`));
    for (const item of unburied.slice(0, limit)) {
      const where = item.codeLinks[0]
        ? dim(` (${item.codeLinks[0].file}:${item.codeLinks[0].line})`)
        : "";
      out.push(
        `  ${yellow("unburied")} ${item.criterion.id.padEnd(5)} ${clip(item.criterion.text, 70)}${where}`,
      );
    }
    if (unburied.length > limit)
      out.push(dim(`  ...and ${unburied.length - limit} more unburied`));
    for (const lie of result.lyingTasks) {
      out.push(
        `  ${red("lying task")} ${lie.task.id} "${clip(lie.task.title, 60)}" is checked, but ${lie.ghostCriteria.join(", ")} has no code`,
      );
    }
  }

  if (report.zombies.length > 0) {
    out.push("");
    out.push(
      bold("Zombie code") + dim(" (exported, but no requirement explains it)"),
    );
    for (const { symbol, bestGuess } of report.zombies.slice(0, limit)) {
      const guess = bestGuess ? dim(` maybe ${bestGuess.criterionId}?`) : "";
      out.push(
        `  ${symbol.name} ${dim(`${symbol.file}:${symbol.line}`)}${guess}`,
      );
    }
    if (report.zombies.length > limit)
      out.push(dim(`  ...and ${report.zombies.length - limit} more`));
  }

  if (report.restlessTests.length > 0) {
    out.push("");
    out.push(
      bold("Restless tests") +
        dim(" (they test something no requirement mentions)"),
    );
    for (const { test } of report.restlessTests.slice(0, limit)) {
      out.push(
        `  "${clip(test.title, 60)}" ${dim(`${test.file}:${test.line}`)}`,
      );
    }
    if (report.restlessTests.length > limit) {
      out.push(dim(`  ...and ${report.restlessTests.length - limit} more`));
    }
  }

  for (const warning of report.warnings)
    out.push(`\n${yellow("warning")} ${warning}`);
  out.push("");
  return out.join("\n");
}
