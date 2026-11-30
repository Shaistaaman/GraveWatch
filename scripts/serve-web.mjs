// Tiny static file server for local testing of site/. Run with: npm run web
import { createReadStream, existsSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";

const site = path.resolve(import.meta.dirname, "../site");
const port = Number(process.env.PORT ?? 5173);
const types = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json" };

http
  .createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const requested = path.join(site, url.pathname === "/" ? "index.html" : url.pathname);
    if (!requested.startsWith(site) || !existsSync(requested) || !statSync(requested).isFile()) {
      response.writeHead(404).end("Not found");
      return;
    }
    response.writeHead(200, { "Content-Type": types[path.extname(requested)] ?? "application/octet-stream" });
    createReadStream(requested).pipe(response);
  })
  .listen(port, () => console.log(`GraveWatch web app: http://localhost:${port}`));
