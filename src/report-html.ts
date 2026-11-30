import { moodFor } from "./mood.js";
import type { CriterionResult, Report } from "./types.js";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const EPITAPHS: Record<CriterionResult["status"], string[]> = {
  alive: [
    "Alive and well, with a test to prove it.",
    "Code and test, hand in hand.",
    "Rises every morning.",
  ],
  unburied: [
    "Code exists. No test has laid it to rest.",
    "Walks the earth, unverified.",
    "One test away from peace.",
  ],
  ghost: [
    "Promised in the spec. No code found.",
    "Whispers in the spec, silent in the code.",
    "Here lies a requirement. Nothing else does.",
  ],
};

function epitaph(status: CriterionResult["status"], id: string): string {
  const options = EPITAPHS[status];
  const index =
    [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % options.length;
  return options[index];
}

function ghostSays(report: Report): string {
  const { totals } = report;
  if (totals.criteria === 0)
    return "Nothing to haunt yet. Write a spec and call me back.";
  if (report.hauntingScore <= 10)
    return "It is awfully quiet here. I may have to find another repo.";
  const parts: string[] = [];
  if (totals.ghost)
    parts.push(
      `${totals.ghost} ghost requirement${totals.ghost === 1 ? "" : "s"}`,
    );
  if (totals.lyingTasks)
    parts.push(
      `${totals.lyingTasks} lying task${totals.lyingTasks === 1 ? "" : "s"}`,
    );
  if (totals.zombies)
    parts.push(
      `${totals.zombies} zombie symbol${totals.zombies === 1 ? "" : "s"}`,
    );
  if (parts.length === 0)
    return "A few things still need a test to rest. Start there.";
  return `I found ${parts.join(", ")}. Shall we lay them to rest, one by one?`;
}

function stone(result: CriterionResult): string {
  const { criterion, status } = result;
  const evidence = [
    ...result.codeLinks.slice(0, 2),
    ...result.testLinks.slice(0, 1),
  ]
    .map((link) => {
      const how = link.tagged
        ? "tagged"
        : `${Math.round(link.confidence * 100)}%`;
      return `<li><span class="kind">${link.type === "test" ? "test" : "code"}</span> ${escapeHtml(link.name)} <small>${escapeHtml(link.file)}:${link.line} · ${how}</small></li>`;
    })
    .join("");
  return `
    <article class="stone ${status}" data-status="${status}">
      <header><span class="id">${escapeHtml(criterion.id)}</span><span class="badge">${status}</span></header>
      <p class="text">${escapeHtml(criterion.text)}</p>
      <ul class="evidence">${evidence || '<li class="none">No evidence found.</li>'}</ul>
      <footer>${escapeHtml(epitaph(status, criterion.id))}</footer>
    </article>`;
}

// @req 5.3, 7.2
/** Self-contained graveyard page: no network, no external assets. */
export function renderHtml(report: Report): string {
  const { totals } = report;
  const mood = moodFor(report.hauntingScore);

  const specSections = report.specs
    .map((result) => {
      const lies = result.lyingTasks
        .map(
          (lie) =>
            `<li><strong>Task ${escapeHtml(lie.task.id)}</strong> “${escapeHtml(lie.task.title)}” is checked off, but ${lie.ghostCriteria
              .map(escapeHtml)
              .join(", ")} has no code.</li>`,
        )
        .join("");
      return `
      <section class="spec">
        <h2>${escapeHtml(result.spec.name)} <span class="spec-score">${result.hauntingScore}/100</span></h2>
        ${lies ? `<div class="liars"><h3>Liars' corner</h3><ul>${lies}</ul></div>` : ""}
        <div class="grid">${result.criteria.map(stone).join("") || '<p class="empty">No acceptance criteria found.</p>'}</div>
      </section>`;
    })
    .join("");

  const zombies = report.zombies
    .map(
      ({ symbol, bestGuess }) =>
        `<li><code>${escapeHtml(symbol.name)}</code> <small>${escapeHtml(symbol.file)}:${symbol.line}${
          bestGuess
            ? ` · maybe requirement ${escapeHtml(bestGuess.criterionId)}?`
            : ""
        }</small></li>`,
    )
    .join("");
  const restless = report.restlessTests
    .map(
      ({ test }) =>
        `<li>“${escapeHtml(test.title)}” <small>${escapeHtml(test.file)}:${test.line}</small></li>`,
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GraveWatch: ${report.hauntingScore}/100 (${mood})</title>
<style>
  :root { --bg:#0b0714; --card:#171026; --ink:#e9e4f5; --mute:#9a8fb5; --purple:#b388ff; --green:#6ee7a8; --amber:#ffb454; --red:#ff6b81; }
  * { box-sizing: border-box; }
  body { margin:0; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color:var(--ink);
    background: radial-gradient(1200px 600px at 50% -10%, #2a1650 0%, transparent 60%), var(--bg); min-height:100vh; }
  main { max-width: 1100px; margin: 0 auto; padding: 32px 20px 80px; }
  .hero { display:flex; gap:32px; align-items:center; flex-wrap:wrap; }
  .gauge { width:150px; height:150px; border-radius:50%; display:grid; place-items:center;
    background: conic-gradient(var(--purple) ${report.hauntingScore * 3.6}deg, #261a40 0); }
  .gauge div { width:118px; height:118px; border-radius:50%; background:var(--bg); display:grid; place-items:center; text-align:center; }
  .gauge b { font-size:38px; line-height:1; } .gauge small { color:var(--mute); text-transform:uppercase; letter-spacing:.12em; font-size:11px; }
  h1 { margin:0; font-size:42px; letter-spacing:.02em; } h1 span { color:var(--purple); }
  .sub { color:var(--mute); margin:6px 0 14px; }
  .pills { display:flex; gap:8px; flex-wrap:wrap; }
  .pill { background:var(--card); border:1px solid #2c2147; border-radius:999px; padding:6px 12px; font-size:13px; }
  .pill.alive b{color:var(--green)} .pill.unburied b{color:var(--amber)} .pill.ghost b{color:var(--red)}
  .guide { display:flex; gap:14px; align-items:flex-start; margin:28px 0 8px; }
  .guide .ghost { font-size:44px; animation: float 3.2s ease-in-out infinite; filter: drop-shadow(0 0 12px #b388ff88); }
  .bubble { background:var(--card); border:1px solid #2c2147; border-radius:14px; padding:12px 16px; max-width:640px; }
  @keyframes float { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
  .filters { display:flex; gap:8px; margin:22px 0 4px; flex-wrap:wrap; }
  .filters button { background:var(--card); color:var(--ink); border:1px solid #2c2147; border-radius:8px; padding:8px 14px; cursor:pointer; font:inherit; }
  .filters button[aria-pressed="true"] { border-color:var(--purple); box-shadow:0 0 0 1px var(--purple) inset; }
  .filters button:focus-visible { outline:2px solid var(--purple); outline-offset:2px; }
  h2 { margin:34px 0 14px; font-size:22px; } .spec-score { color:var(--purple); font-size:15px; margin-left:8px; }
  .grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap:16px; }
  .stone { background:linear-gradient(180deg,#1d1431,#140d24); border:1px solid #2c2147; border-radius:90px 90px 14px 14px;
    padding:26px 18px 16px; display:flex; flex-direction:column; gap:10px; min-height:210px; }
  .stone header { display:flex; justify-content:space-between; align-items:center; margin-top:6px; }
  .id { font-weight:700; font-size:18px; } .badge { font-size:11px; text-transform:uppercase; letter-spacing:.1em; padding:3px 8px; border-radius:999px; }
  .text { margin:0; font-size:14px; line-height:1.45; }
  .evidence { list-style:none; padding:0; margin:0; font-size:12px; color:var(--mute); display:grid; gap:4px; }
  .evidence .kind { color:var(--ink); background:#2c2147; border-radius:4px; padding:0 5px; margin-right:4px; }
  .stone footer { margin-top:auto; font-size:12px; font-style:italic; color:var(--mute); }
  .stone.alive { border-color:#1f5a40; box-shadow:0 0 18px #6ee7a822; } .stone.alive .badge { background:#12392a; color:var(--green); }
  .stone.unburied { border-color:#6b4a14; box-shadow:0 0 18px #ffb45422; } .stone.unburied .badge { background:#3a280a; color:var(--amber); }
  .stone.ghost { border-color:#7a2a3a; border-style:dashed; opacity:.92; box-shadow:0 0 26px #ff6b8133; animation: float 4s ease-in-out infinite; }
  .stone.ghost .badge { background:#3d111c; color:var(--red); }
  .liars { background:#2a0f19; border:1px solid #7a2a3a; border-radius:12px; padding:4px 18px 10px; margin-bottom:16px; }
  .liars h3 { color:var(--red); margin:12px 0 4px; } .liars li { margin:6px 0; font-size:14px; }
  .lists { display:grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap:18px; margin-top:34px; }
  .panel { background:var(--card); border:1px solid #2c2147; border-radius:14px; padding:6px 18px 16px; }
  .panel li { margin:6px 0; font-size:14px; } small { color:var(--mute); } code { color:var(--purple); }
  .hidden { display:none; } .warn { color:var(--amber); } footer.page { margin-top:48px; color:var(--mute); font-size:12px; }
  @media (prefers-reduced-motion: reduce) { .guide .ghost, .stone.ghost { animation:none } }
</style>
</head>
<body>
<main>
  <section class="hero">
    <div class="gauge" role="img" aria-label="Haunting score ${report.hauntingScore} out of 100"><div><span><b>${report.hauntingScore}</b><br><small>${mood}</small></span></div></div>
    <div>
      <h1>Grave<span>Watch</span></h1>
      <p class="sub">Your specs, checked against your code. Scanned ${escapeHtml(report.generatedAt)}.</p>
      <div class="pills">
        <span class="pill alive"><b>${totals.alive}</b> alive</span>
        <span class="pill unburied"><b>${totals.unburied}</b> unburied</span>
        <span class="pill ghost"><b>${totals.ghost}</b> ghost</span>
        <span class="pill"><b>${totals.zombies}</b> zombie symbols</span>
        <span class="pill"><b>${totals.restlessTests}</b> restless tests</span>
        <span class="pill"><b>${totals.lyingTasks}</b> lying tasks</span>
      </div>
    </div>
  </section>

  <div class="guide"><div class="ghost" aria-hidden="true">👻</div><div class="bubble">${escapeHtml(ghostSays(report))}</div></div>
  ${report.warnings.map((warning) => `<p class="warn">⚠ ${escapeHtml(warning)}</p>`).join("")}

  <div class="filters" role="group" aria-label="Filter tombstones">
    <button type="button" data-filter="all" aria-pressed="true">All</button>
    <button type="button" data-filter="ghost" aria-pressed="false">Ghosts</button>
    <button type="button" data-filter="unburied" aria-pressed="false">Unburied</button>
    <button type="button" data-filter="alive" aria-pressed="false">Alive</button>
  </div>

  ${specSections}

  <div class="lists">
    <div class="panel"><h3>Zombie code</h3><p><small>Exported code in files that no requirement explains.</small></p>
      <ul>${zombies || "<li>None. The dead stay dead.</li>"}</ul></div>
    <div class="panel"><h3>Restless tests</h3><p><small>Tests for something no requirement mentions.</small></p>
      <ul>${restless || "<li>None. Every test has a purpose.</li>"}</ul></div>
  </div>

  <footer class="page">GraveWatch matches by names, comments, task file references and @req tags. A ghost means no evidence was found, so add a tag to correct any verdict.</footer>
</main>
<script>
  document.querySelectorAll('[data-filter]').forEach(function (button) {
    button.addEventListener('click', function () {
      var filter = button.getAttribute('data-filter');
      document.querySelectorAll('[data-filter]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === button)); });
      document.querySelectorAll('.stone').forEach(function (stone) {
        stone.classList.toggle('hidden', filter !== 'all' && stone.getAttribute('data-status') !== filter);
      });
    });
  });
</script>
</body>
</html>
`;
}
