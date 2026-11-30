# Design Document

## Overview

GraveWatch is a local, read-only TypeScript tool. One scan pipeline feeds three
front ends: a CLI, an HTML graveyard page, and an MCP server.

```
.kiro/specs/*  ──► specs.ts ──┐
                              ├─► matcher.ts ─► analyze.ts ─► Report ─┬─► report-text.ts (CLI)
source + tests ─► scanner.ts ─┘                                       ├─► report-html.ts (graveyard)
                                                                      └─► mcp.ts (tools for Kiro)
```

## Components

- `specs.ts`: parses `requirements.md` into criteria with ids like `1.2`, and `tasks.md` into tasks with checkbox status and requirement references.
- `scanner.ts`: walks the repo, skips dependency, build and hidden folders, extracts exported symbols from source files and test titles from test files.
- `matcher.ts`: links symbols and tests to criteria. Explicit tags (`@req 1.2`) link at confidence 1. Otherwise keyword overlap decides.
- `analyze.ts`: classifies criteria, finds lying tasks, zombie code and restless tests, and computes haunting scores.
- `report-text.ts`, `report-html.ts`: render the report. The HTML page is one self-contained file.
- `cli.ts`, `mcp.ts`: the two entry points.

## Matching

1. Each criterion becomes a list of stemmed keywords, with EARS filler words removed.
2. Each keyword gets a weight from how rare it is among that spec's criteria, so "email" counts more than "order".
3. An item (symbol or test) links to a criterion when it covers at least half of the three most distinctive keywords and its weighted score reaches the threshold (default 0.5).
4. Every link keeps its confidence so the report can show why it exists.
5. Kiro tasks usually name the file that implements them ("Create `assign_labels.ts`"). When a task names a file that exists, that file counts as code evidence (confidence 0.8) for the requirements the task references. This covers scripts and private helpers that no keyword would reach.
6. Private functions (not exported) count as evidence too, but never as zombie code.

This is a heuristic. Tags exist so a team can make any link exact.

## Classification

| Result        | Rule                                                                 |
| ------------- | -------------------------------------------------------------------- |
| alive         | criterion has a code link and a test link                            |
| unburied      | code link, no test link                                              |
| ghost         | no code link                                                         |
| lying task    | task is checked, and a referenced criterion is a ghost               |
| zombie code   | exported symbol that links to nothing, in a file where nothing links |
| restless test | test that links to no criterion                                      |

Zombie code is judged per file so helper functions inside an explained file do not count as noise.

## Scores

- Spec score = `round((1 - (alive + 0.5 * unburied) / total) * 100)`.
- Repository score = `0.85 * criteria score + 0.15 * zombie share`.
- 0 to 10 is peaceful, 11 to 30 uneasy, 31 to 60 haunted, above 60 cursed.

## Privacy and safety

- Files are read, never changed. Output goes only to paths the user names.
- There are no network calls and no telemetry.
- The MCP server runs over stdio and only exposes read-only tools.
- The web app has no backend. The browser talks only to GitHub (`api.github.com` for the file list, `raw.githubusercontent.com` for file contents). An optional token is held in memory for the session and sent only to GitHub.

## Web app

The scan engine is pure: it takes a map of `path -> text` and returns a `Report`. Two adapters feed it.

```
CLI / MCP : node-io.ts reads the folder from disk ─┐
                                                    ├─► analyzeFiles(files) ─► Report ─► report-html.ts
Web       : github.ts fetches files from GitHub ───┘
```

- `github.ts` parses the URL, reads the file tree in one API call, picks the spec files and the code files within fetch limits (file count, file size), and downloads them in parallel.
- The page shows the report inside a sandboxed iframe (`srcdoc`, scripts allowed, no same-origin access), so repository text can never reach the page itself.
- A built-in sample project ships as `sample.json`, so the first click works without GitHub.
- Limits: 300 files, 200 KB per file. Skipped files are listed in the report warnings.

## Error handling

- A spec without `requirements.md` is skipped with a warning.
- A missing specs folder yields a warning and a score of 0.
- Files over 512 KB are skipped.
