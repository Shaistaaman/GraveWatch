import { analyzeFiles } from "../src/analyze.js";
import { GitHubError, fetchRepository, parseRepoUrl } from "../src/github.js";
import { renderHtml } from "../src/report-html.js";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const form = $<HTMLFormElement>("scan-form");
const urlInput = $<HTMLInputElement>("repo-url");
const tokenInput = $<HTMLInputElement>("token");
const scanButton = $<HTMLButtonElement>("scan-button");
const sampleButton = $<HTMLButtonElement>("sample-button");
const chips = $<HTMLDivElement>("chips");
const statusBox = $<HTMLDivElement>("status");
const errorBox = $<HTMLDivElement>("error");
const results = $<HTMLElement>("results");
const resultsTitle = $<HTMLSpanElement>("results-title");
const frame = $<HTMLIFrameElement>("report");
const download = $<HTMLAnchorElement>("download");

let downloadUrl: string | undefined;

function setBusy(busy: boolean) {
  scanButton.disabled = busy;
  sampleButton.disabled = busy;
  scanButton.textContent = busy ? "Summoning…" : "Summon the ghosts";
}

function showError(title: string, message: string) {
  errorBox.innerHTML = "";
  const strong = document.createElement("strong");
  strong.textContent = title;
  const paragraph = document.createElement("p");
  paragraph.textContent = message;
  errorBox.append(strong, paragraph);
  errorBox.style.display = "block";
  results.style.display = "none";
}

function clearMessages() {
  errorBox.style.display = "none";
  statusBox.textContent = "";
}

function showReport(name: string, files: Map<string, string>, warnings: string[]) {
  const report = analyzeFiles(files, { root: name, warnings });
  const html = renderHtml(report);
  frame.srcdoc = html;
  resultsTitle.textContent = `${name}: haunting score ${report.hauntingScore}/100`;

  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = URL.createObjectURL(new Blob([html], { type: "text/html" }));
  download.href = downloadUrl;
  download.download = `gravewatch-${name.replace(/[^\w.-]+/g, "-")}.html`;

  results.style.display = "block";
  results.scrollIntoView({ behavior: "smooth", block: "start" });
}

// @req 8.1
async function scanRepository(input: string) {
  clearMessages();
  const ref = parseRepoUrl(input);
  if (!ref) {
    showError("That does not look like a GitHub repo", "Use a link like https://github.com/owner/repo, or just owner/repo.");
    return;
  }
  setBusy(true);
  statusBox.textContent = `Looking for ghosts in ${ref.owner}/${ref.repo}…`;
  try {
    const fetched = await fetchRepository(ref, {
      token: tokenInput.value.trim() || undefined,
      onProgress: (done, total) => {
        statusBox.textContent = `Summoning files… ${done}/${total}`;
      },
    });
    statusBox.textContent = "";
    showReport(fetched.name, fetched.files, fetched.warnings);
  } catch (error) {
    statusBox.textContent = "";
    // @req 8.3
    if (error instanceof GitHubError) {
      const titles: Record<GitHubError["kind"], string> = {
        "bad-url": "That does not look like a GitHub repo",
        "not-found": "Repository not found",
        "rate-limit": "GitHub's request limit was reached",
        "bad-token": "GitHub rejected the token",
        "no-specs": "No Kiro specs here",
        network: "Could not reach GitHub",
        other: "GitHub had a problem",
      };
      showError(titles[error.kind], error.message);
    } else {
      showError("Something went wrong", "Unexpected error while scanning. Try again, or try the sample project.");
      console.error(error);
    }
  } finally {
    setBusy(false);
  }
}

// @req 8.6
async function scanSample() {
  clearMessages();
  setBusy(true);
  try {
    const response = await fetch("sample.json");
    const sample = (await response.json()) as { name: string; files: Record<string, string> };
    showReport(sample.name, new Map(Object.entries(sample.files)), []);
  } catch {
    showError("Could not load the sample", "Reload the page and try again.");
  } finally {
    setBusy(false);
  }
}

async function loadExamples() {
  try {
    const response = await fetch("examples.json");
    const examples = (await response.json()) as { label: string; url: string }[];
    for (const example of examples) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = example.label;
      button.addEventListener("click", () => {
        urlInput.value = example.url;
        void scanRepository(example.url);
      });
      chips.append(button);
    }
  } catch {
    // Examples are optional.
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  void scanRepository(urlInput.value);
});
sampleButton.addEventListener("click", () => void scanSample());
void loadExamples();

// Share a result with a link: ?repo=owner/repo
const preset = new URLSearchParams(location.search).get("repo");
if (preset) {
  urlInput.value = preset;
  void scanRepository(preset);
}
