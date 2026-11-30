#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { moodFor } from "./mood.js";
import { scanRepository } from "./node-io.js";
import type { Report } from "./types.js";

const defaultRoot = process.env.GRAVEWATCH_ROOT ?? process.cwd();

const pathArg = z
  .string()
  .optional()
  .describe("Repository folder to scan. Defaults to the workspace.");

function asText(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] };
}

async function scan(path?: string): Promise<Report> {
  return scanRepository({ root: path ?? defaultRoot });
}

const server = new McpServer({ name: "gravewatch", version: "0.1.0" });

// @req 6.1
server.registerTool(
  "list_ghost_requirements",
  {
    description:
      "List acceptance criteria that have no code behind them (ghost requirements), plus tasks that are checked off but have no code (lying tasks).",
    inputSchema: { path: pathArg },
  },
  async ({ path }) => {
    const report = await scan(path);
    return asText({
      ghosts: report.specs.flatMap((result) =>
        result.criteria
          .filter((item) => item.status === "ghost")
          .map((item) => ({ spec: result.spec.name, id: item.criterion.id, text: item.criterion.text })),
      ),
      lyingTasks: report.specs.flatMap((result) =>
        result.lyingTasks.map((lie) => ({
          spec: result.spec.name,
          task: lie.task.id,
          title: lie.task.title,
          missing: lie.ghostCriteria,
        })),
      ),
    });
  },
);

// @req 6.2
server.registerTool(
  "list_zombie_code",
  {
    description:
      "List exported code that no requirement explains (zombie code), and tests that no requirement mentions (restless tests).",
    inputSchema: { path: pathArg },
  },
  async ({ path }) => {
    const report = await scan(path);
    return asText({
      zombies: report.zombies.map(({ symbol, bestGuess }) => ({
        name: symbol.name,
        file: symbol.file,
        line: symbol.line,
        closestRequirement: bestGuess?.criterionId,
      })),
      restlessTests: report.restlessTests.map(({ test }) => ({
        title: test.title,
        file: test.file,
        line: test.line,
      })),
    });
  },
);

// @req 6.3
server.registerTool(
  "get_requirement_status",
  {
    description:
      "Get the status (alive, unburied or ghost) of one acceptance criterion, with the code and tests linked to it.",
    inputSchema: {
      id: z.string().describe('Criterion id such as "2.1".'),
      spec: z.string().optional().describe("Spec folder name, if the id exists in several specs."),
      path: pathArg,
    },
  },
  async ({ id, spec, path }) => {
    const report = await scan(path);
    const matches = report.specs
      .filter((result) => !spec || result.spec.name === spec)
      .flatMap((result) =>
        result.criteria
          .filter((item) => item.criterion.id === id)
          .map((item) => ({
            spec: result.spec.name,
            id: item.criterion.id,
            text: item.criterion.text,
            status: item.status,
            code: item.codeLinks,
            tests: item.testLinks,
          })),
      );
    if (matches.length === 0) {
      return { ...asText({ error: `No criterion with id ${id} found.` }), isError: true };
    }
    return asText(matches);
  },
);

// @req 6.4
server.registerTool(
  "get_haunting_summary",
  {
    description: "Get the haunting score (0 peaceful, 100 cursed) with totals and a score for each spec.",
    inputSchema: { path: pathArg },
  },
  async ({ path }) => {
    const report = await scan(path);
    return asText({
      hauntingScore: report.hauntingScore,
      mood: moodFor(report.hauntingScore),
      totals: report.totals,
      specs: report.specs.map((result) => ({ name: result.spec.name, hauntingScore: result.hauntingScore })),
      warnings: report.warnings,
    });
  },
);

// @req 7.2 (stdio only, no network)
await server.connect(new StdioServerTransport());
