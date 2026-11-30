// Builds the static web app into site/. Run with: npm run web:build
import { build } from "esbuild";
import { promises as fs } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const site = path.join(root, "site");
await fs.rm(site, { recursive: true, force: true });
await fs.mkdir(site, { recursive: true });

await build({
  entryPoints: [path.join(root, "web/main.ts")],
  outfile: path.join(site, "app.js"),
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2022",
  platform: "browser",
  logLevel: "warning",
});

await fs.copyFile(path.join(root, "web/index.html"), path.join(site, "index.html"));
await fs.copyFile(path.join(root, "web/examples.json"), path.join(site, "examples.json"));

// Built-in sample: the haunted shop, so the first click works without GitHub.
const sampleRoot = path.join(root, "examples/haunted-shop");
const files = {};
async function collect(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await collect(full);
    else if (/\.(ts|md)$/.test(entry.name)) {
      files[path.relative(sampleRoot, full).split(path.sep).join("/")] = await fs.readFile(full, "utf8");
    }
  }
}
await collect(sampleRoot);
await fs.writeFile(path.join(site, "sample.json"), JSON.stringify({ name: "haunted-shop (sample)", files }));

console.log(`Built site/ (${Object.keys(files).length} sample files)`);
