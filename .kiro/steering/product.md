# GraveWatch product rules

GraveWatch finds drift between Kiro specs and code. It is a small, focused tool
for developers. Keep it that way.

## Principles

- **Local and read-only.** Never modify the scanned repo. The CLI and MCP server make no network calls. The web app runs in the browser and contacts only GitHub. Write only to paths the user passes with `--html` or `--json`.
- **No backend.** The web app is static files. Repository contents never go to a server we run, and a GitHub token is never stored.
- **Explain every verdict.** A ghost, zombie or link must show its evidence (file, line, confidence). No unexplained scores.
- **Prefer false negatives over noise.** A tool that cries ghost on every helper function gets deleted. Tune toward fewer, clearer findings.
- **Tags beat guesses.** Support explicit `@req 1.2` tags everywhere heuristics are used.

## Voice

Spooky, brief, and useful. A joke is welcome only if the next step stays obvious.

- Good: "Promised in the spec. Never built."
- Bad: "Ye olde requirement hath perished in the dark of night."

Error messages say what happened and what to do next. Keep the jokes in the HTML report and out of CLI errors.

## Names

Use these terms consistently: ghost requirement, unburied requirement, alive requirement, zombie code, restless test, lying task, haunting score.
