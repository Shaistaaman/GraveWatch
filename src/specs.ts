import { extractRequirementTags } from "./text.js";
import type { Criterion, Spec, Task } from "./types.js";

const REQUIREMENT_HEADING =
  /^#{2,4}\s*(?:Requirement\s+)?(\d+)\s*[:.\-–]?\s*(.*)$/i;
const NUMBERED_ITEM = /^\s{0,3}(\d+)\.\s+(.*)$/;
const STORY = /^\*\*User Story:\*\*\s*(.*)$/i;

// @req 1.1
/** Parse requirements.md into acceptance criteria with dotted ids. */
export function parseRequirements(markdown: string): Criterion[] {
  const criteria: Criterion[] = [];
  let requirementId: string | undefined;
  let requirementTitle = "";
  let current: Criterion | undefined;

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    const heading = line.match(REQUIREMENT_HEADING);
    if (heading && (/requirement/i.test(line) || line.startsWith("###"))) {
      requirementId = heading[1];
      requirementTitle = heading[2].trim();
      current = undefined;
      continue;
    }
    if (requirementId === undefined) continue;

    const story = line.match(STORY);
    if (story && !requirementTitle) requirementTitle = story[1].trim();

    const item = line.match(NUMBERED_ITEM);
    if (item) {
      current = {
        id: `${requirementId}.${item[1]}`,
        requirementId,
        requirementTitle,
        text: item[2].trim(),
      };
      criteria.push(current);
    } else if (current && /^\s{2,}\S/.test(rawLine)) {
      current.text += ` ${line.trim()}`;
    } else if (
      line.trim() === "" ||
      line.startsWith("#") ||
      line.startsWith("**")
    ) {
      current = undefined;
    }
  }
  return criteria;
}

const TASK_LINE =
  /^(\s*)[-*]\s*\[( |x|X|-)\]\*?\s*(?:(\d+(?:\.\d+)*)\.?\s+)?(.*)$/;

// @req 1.2
/** Parse tasks.md into tasks with checkbox status and requirement references. */
export function parseTasks(markdown: string): Task[] {
  const tasks: Task[] = [];
  let current: Task | undefined;
  let autoId = 0;

  for (const line of markdown.split(/\r?\n/)) {
    const match = line.match(TASK_LINE);
    if (match) {
      autoId += 1;
      current = {
        id: match[3] ?? String(autoId),
        title: match[4].replace(/_Requirements?:.*$/i, "").trim(),
        done: match[2].toLowerCase() === "x",
        requirementRefs: extractRequirementTags(match[4]),
      };
      tasks.push(current);
    } else if (current) {
      for (const ref of extractRequirementTags(line)) {
        if (!current.requirementRefs.includes(ref))
          current.requirementRefs.push(ref);
      }
    }
  }
  return tasks;
}

// @req 1.1, 1.3
/** Find every spec folder under .kiro/specs and parse it. Skip any without requirements.md. */
export function specsFromFiles(
  files: ReadonlyMap<string, string>,
  specsDir = ".kiro/specs",
): { specs: Spec[]; warnings: string[] } {
  const base = specsDir.replace(/\/+$/, "");
  const warnings: string[] = [];
  const specs: Spec[] = [];

  const names = new Set<string>();
  for (const file of files.keys()) {
    if (!file.startsWith(`${base}/`)) continue;
    const parts = file.slice(base.length + 1).split("/");
    if (parts.length >= 2) names.add(parts[0]);
  }
  if (names.size === 0) {
    warnings.push(`No specs folder found at ${base}.`);
    return { specs, warnings };
  }

  for (const name of [...names].sort()) {
    const dir = `${base}/${name}`;
    const requirementsText = files.get(`${dir}/requirements.md`);
    if (requirementsText === undefined) {
      warnings.push(`Skipped spec "${name}": it has no requirements.md.`);
      continue;
    }
    const tasksText = files.get(`${dir}/tasks.md`);
    specs.push({
      name,
      dir,
      criteria: parseRequirements(requirementsText),
      // A spec without tasks.md is fine.
      tasks: tasksText === undefined ? [] : parseTasks(tasksText),
    });
  }
  return { specs, warnings };
}

/** Turn task references like "2" or "2.1" into the criterion ids they cover. */
export function expandRefs(spec: Spec, refs: string[]): string[] {
  const ids = new Set<string>();
  for (const ref of refs) {
    for (const criterion of spec.criteria) {
      if (criterion.id === ref || criterion.requirementId === ref) ids.add(criterion.id);
    }
  }
  return [...ids];
}
