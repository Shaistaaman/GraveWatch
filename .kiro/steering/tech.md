# GraveWatch technical rules

## Stack

- TypeScript (strict), ESM, Node 20 or newer. Run during development with `tsx`.
- Runtime dependencies: only `@modelcontextprotocol/sdk` and `zod`. Do not add more without a strong reason. No CLI framework, no HTML framework.
- The HTML report must stay one self-contained file: inline CSS, a few lines of inline JS, no external fonts, images or scripts.

## Conventions

- Imports use the `.js` extension (NodeNext resolution).
- Pure functions for parsing, matching and scoring. Only `scanner.ts`, `specs.ts` (discovery) and `cli.ts` touch the filesystem.
- Escape all repo-derived text before putting it in HTML (`escapeHtml` in `report-html.ts`).
- Keep matching deterministic: sort ties, no randomness, no network or model calls.

## Commands

- `npm run typecheck` before finishing any change.
- `npm run scan` runs GraveWatch on itself.
- `npm run demo` scans `examples/haunted-shop` and writes `reports/haunted-shop.html`.
- `npm run mcp` starts the MCP server on stdio.

## Secrets

There are no API keys in this project. If one is ever needed, read it from the environment and list `.env` in `.gitignore`.
