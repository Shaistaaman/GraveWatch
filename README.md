# 👻 GraveWatch

**Your specs, checked against your code. Finds the requirements nobody built and the code nobody asked for.**

Spec-driven development has a quiet failure mode: the spec and the code slowly stop matching. GraveWatch reads your Kiro specs (`.kiro/specs/*`) and your repo, then tells you where they have drifted.

| Finding                     | Meaning                                                        |
| --------------------------- | -------------------------------------------------------------- |
| 👻 **Ghost requirement**    | An acceptance criterion with no code behind it                 |
| ⚰️ **Unburied requirement** | Code exists, but no test lays it to rest                       |
| ✅ **Alive requirement**    | Code and a test both exist                                     |
| 🧟 **Zombie code**          | Exported code that no requirement explains                     |
| 😵 **Restless test**        | A test for something no requirement mentions                   |
| 🤥 **Lying task**           | A task checked off in `tasks.md` whose requirement has no code |

Each spec and the whole repo get a **haunting score** from 0 (peaceful) to 100 (cursed).

Read-only, no telemetry, no API keys. The CLI and MCP server make no network calls. The web app runs in your browser and talks only to GitHub.

## How it fits together

One pure engine takes a map of `path → text` and returns a report. Two adapters feed it files, and three front ends show the result.

```mermaid
flowchart LR
    subgraph IN["Where the files come from"]
        GH["GitHub repo<br/>(public, or private with a token)"]
        DISK["Local folder"]
    end

    subgraph ADAPT["Adapters"]
        GHJS["github.ts<br/>fetch specs + code<br/>(300 files max)"]
        NODE["node-io.ts<br/>read folder<br/>(read-only)"]
    end

    subgraph ENGINE["Engine (pure, no disk, no network)"]
        direction TB
        SPECS["specs.ts<br/>parse requirements.md<br/>and tasks.md"]
        SCAN["scanner.ts<br/>exports, tests,<br/>@req tags"]
        MATCH["matcher.ts<br/>keyword match + confidence<br/>tags + files named in tasks"]
        ANALYZE["analyze.ts<br/>classify + haunting score"]
        SPECS --> MATCH
        SCAN --> MATCH
        MATCH --> ANALYZE
    end

    REPORT[("Report<br/>ghost, unburied, alive<br/>zombie, restless, lying")]

    subgraph OUT["Front ends"]
        WEB["Web app<br/>graveyard page<br/>in a sandboxed iframe"]
        CLI["CLI<br/>text, --json, --html<br/>--fail-above for CI"]
        MCP["MCP server<br/>4 read-only tools"]
    end

    KIRO(["Kiro agent"])

    GH --> GHJS --> ENGINE
    DISK --> NODE --> ENGINE
    ANALYZE --> REPORT
    REPORT --> WEB
    REPORT --> CLI
    REPORT --> MCP
    MCP <-->|"stdio"| KIRO
```

## Web app: paste a GitHub URL

```bash
npm run web          # builds site/ and serves http://localhost:5173
```

Paste `https://github.com/owner/repo` (or `owner/repo`) and press **Summon the ghosts**. The page fetches the repo's `.kiro/specs` and code straight from GitHub, scans it in your browser and shows the graveyard. There is no GraveWatch server.

- **No repo handy?** "Try the haunted shop" scans a built-in sample without contacting GitHub.
- **Share a result:** `http://localhost:5173/?repo=owner/repo` scans on load.
- **Private repos or rate limits:** open "Private repo, or hit GitHub's rate limit?" and paste a GitHub token with read access. It is sent only to GitHub, held in memory for the tab, and never stored.
- **Limits:** 300 files, 200 KB each. The report lists what was skipped.
- **Add your own example buttons** by editing `web/examples.json`: `[{ "label": "My project", "url": "https://github.com/me/project" }]`.
- **Deploy:** `site/` is a static folder. `.github/workflows/pages.yml` publishes it to GitHub Pages on every push to `main` (enable Pages with the "GitHub Actions" source in the repo settings). Netlify or Vercel work the same way: build command `npm run web:build`, publish directory `site`.

## Try it in 60 seconds

```bash
npm install
npm run demo            # scans examples/haunted-shop and writes reports/haunted-shop.html
open reports/haunted-shop.html
```

The demo shop is haunted on purpose: a discount feature that was checked off but never built, a receipt email nobody wrote, and zombie code from a 2023 migration. Expected result: score **36/100**, 2 ghosts, 1 unburied, 2 lying tasks, 3 zombie symbols, 1 restless test.

Scan any repo that has `.kiro/specs`:

```bash
npx tsx src/cli.ts scan path/to/repo --html graveyard.html --json report.json
npx tsx src/cli.ts scan . --fail-above 40      # exit code 1 if too haunted (good for CI)
```

Or build once: `npm run build`, then `node dist/cli.js scan .` (or `npm link` for a `gravewatch` command).

## Let Kiro use it (MCP)

Add this to `.kiro/settings/mcp.json` (the `.kiro/settings` folder is where Kiro reads MCP servers from):

```json
{
  "mcpServers": {
    "gravewatch": {
      "command": "npx",
      "args": ["tsx", "src/mcp.ts"],
      "disabled": false,
      "autoApprove": [
        "list_ghost_requirements",
        "list_zombie_code",
        "get_requirement_status",
        "get_haunting_summary"
      ]
    }
  }
}
```

Then ask Kiro: _"Which requirements are still ghosts? Build the first one."_ Tools: `list_ghost_requirements`, `list_zombie_code`, `get_requirement_status`, `get_haunting_summary`. All are read-only.

## How matching works

1. Each acceptance criterion becomes weighted keywords. Rare words ("email", "receipt") count more than common ones ("order").
2. A function or test links to a criterion when it covers at least half of the three most distinctive keywords and reaches the confidence threshold (default 0.5).
3. **Tasks that name a file count.** Kiro tasks like "Create `assign_labels.ts`" link that file, when it exists, to the requirements the task references.
4. **Tags make any link exact.** Put `// @req 2.1` (or `# @req 2.1` in Python) above code, or the Kiro task form `_Requirements: 2.1_` in `tasks.md`. A tag links at 100% confidence, including above non-exported code.

Honest limits: matching is a keyword heuristic, not understanding. Expect misses on abstract wording and use tags there. It reads TypeScript, JavaScript and Python only, so requirements implemented in YAML workflows, Go, Java and so on will show as ghosts. Criterion ids are not namespaced by spec, so a tag `1.2` applies to every spec that has a `1.2`.

Zombie code is judged per file: an unexplained export counts only when nothing else in its file links to a requirement. This keeps helper functions from drowning the signal.

## How we used Kiro

GraveWatch was built with Kiro and uses every part of it. Everything is in [`.kiro/`](.kiro).

- **Specs.** [`.kiro/specs/gravewatch/`](.kiro/specs/gravewatch) holds EARS requirements, a design and a task list. We wrote the spec before any code, and the code is named after it. The spec also doubles as the test input: GraveWatch scans its own spec (`npm run scan`).
- **Steering.** [`product.md`](.kiro/steering/product.md) sets the rules (local only, explain every verdict, prefer false negatives over noise) and the spooky-but-useful voice. [`tech.md`](.kiro/steering/tech.md) fixes the stack and a two-dependency limit. [`spec-traceability.md`](.kiro/steering/spec-traceability.md) activates when Kiro edits `src/**` and tells it to name and tag code after the requirement it serves.
- **Hooks.** [`.kiro/hooks/`](.kiro/hooks): a rescan after every completed task, a rescan when `requirements.md` or `tasks.md` is saved, and a guard against writing secrets into the public repo.
- **MCP.** GraveWatch is itself an MCP server (see above), so Kiro can ask whether a task it just finished really left no ghost behind.
- **Vibe coding.** Used for the graveyard page: tombstone cards, the floating ghost guide and the epitaphs.

### Where Kiro surprised us

- **GraveWatch scanned itself and scored 84/100, "cursed".** Most criteria showed as ghosts, because the entry points (`cli.ts`, `mcp.ts`) export nothing and the heuristic could not connect abstract wording to function names. That finding led to tag anchors for non-exported code and to the traceability steering file.
- **The first demo run missed a planted ghost.** "Email a receipt" matched `createOrderFromCart` through the shared words "order" and "create". That led to the rule that an item must cover the _distinctive_ keywords.

## Project layout

```
src/specs.ts       parse requirements.md and tasks.md
src/scanner.ts     read source files, exports, tests and @req tags
src/matcher.ts     link code and tests to criteria, with confidence
src/analyze.ts     classify, find lying tasks and zombies, score (pure: works on a map of files)
src/node-io.ts     read a folder from disk for the CLI and MCP server
src/github.ts      fetch a repo's specs and code from GitHub for the web app
src/report-*.ts    text summary and the graveyard HTML page
src/cli.ts         command line
src/mcp.ts         MCP server
web/               the web app (index.html, main.ts); `npm run web:build` writes site/
examples/haunted-shop/   a deliberately haunted demo project
.kiro/                   specs, steering, hooks
```

## Development

```bash
npm run typecheck
npm run scan     # GraveWatch scans itself
```

Optional `.gravewatch.json` at the repo root: `{ "ignore": ["examples"], "threshold": 0.5, "specsDir": ".kiro/specs" }`.

MIT licensed.
