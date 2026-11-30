#!/usr/bin/env node
import { promises as fs } from "node:fs";
import path from "node:path";
import { scanRepository } from "./node-io.js";
import { renderHtml } from "./report-html.js";
import { renderText } from "./report-text.js";

const HELP = `GraveWatch: find ghost requirements and zombie code.

Usage:
  gravewatch scan [path] [options]

Options:
  --html <file>         Write the graveyard page
  --json <file>         Write the full report as JSON
  --fail-above <0-100>  Exit with code 1 if the haunting score is higher
  --threshold <0-1>     Minimum match confidence (default 0.5)
  --specs <dir>         Specs folder, relative to the path (default .kiro/specs)
  --ignore <path>       Extra folder to skip (repeatable)
  -h, --help            Show this help

Reads files only. Writes only the paths you name. Makes no network requests.`;

interface Args {
  command?: string;
  root: string;
  html?: string;
  json?: string;
  failAbove?: number;
  threshold?: number;
  specs?: string;
  ignore: string[];
  help: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { root: ".", ignore: [], help: false };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      const value = argv[++i];
      if (value === undefined) throw new Error(`Missing value for ${arg}`);
      return value;
    };
    const numberValue = () => {
      const value = Number(next());
      if (Number.isNaN(value)) throw new Error(`${arg} needs a number`);
      return value;
    };
    switch (arg) {
      case "-h":
      case "--help":
        args.help = true;
        break;
      case "--html":
        args.html = next();
        break;
      case "--json":
        args.json = next();
        break;
      case "--fail-above":
        args.failAbove = numberValue();
        break;
      case "--threshold":
        args.threshold = numberValue();
        break;
      case "--specs":
        args.specs = next();
        break;
      case "--ignore":
        args.ignore.push(next());
        break;
      default:
        if (arg.startsWith("-")) throw new Error(`Unknown option ${arg}`);
        positional.push(arg);
    }
  }
  args.command = positional[0];
  if (positional[1]) args.root = positional[1];
  return args;
}

// @req 7.1
async function writeOutput(file: string, content: string): Promise<void> {
  await fs.mkdir(path.dirname(path.resolve(file)), { recursive: true });
  await fs.writeFile(file, content, "utf8");
}

async function run(): Promise<number> {
  let args: Args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`${(error as Error).message}\n\n${HELP}`);
    return 2;
  }
  if (args.help || !args.command) {
    console.log(HELP);
    return args.help ? 0 : 2;
  }
  if (args.command !== "scan") {
    console.error(`Unknown command "${args.command}".\n\n${HELP}`);
    return 2;
  }

  const report = await scanRepository({
    root: args.root,
    specsDir: args.specs,
    threshold: args.threshold,
    ignore: args.ignore,
  });
  console.log(renderText(report));

  // @req 5.2
  if (args.json) {
    await writeOutput(args.json, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`JSON report: ${args.json}`);
  }
  if (args.html) {
    await writeOutput(args.html, renderHtml(report));
    console.log(`Graveyard page: ${args.html}`);
  }
  // @req 5.4
  if (args.failAbove !== undefined && report.hauntingScore > args.failAbove) {
    console.error(
      `Haunting score ${report.hauntingScore} is above ${args.failAbove}.`,
    );
    return 1;
  }
  return 0;
}

run().then(
  (code) => process.exit(code),
  (error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(2);
  },
);
