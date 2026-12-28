// Serveur Node de production : fichiers statiques de dist/client + rendu SSR via dist/server/server.js
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, extname, normalize } from "node:path";
import { Readable } from "node:stream";
import handler from "./dist/server/server.js";

const PORT = Number(process.env.PORT ?? 3000);
const CLIENT_DIR = join(process.cwd(), "dist/client");
const TYPES = {
  ".js": "text/javascript", ".css": "text/css", ".html": "text/html",
  ".ico": "image/x-icon", ".png": "image/png", ".svg": "image/svg+xml",
  ".txt": "text/plain", ".json": "application/json", ".woff2": "font/woff2",
};

async function tryStatic(pathname) {
  const file = normalize(join(CLIENT_DIR, decodeURIComponent(pathname)));
  if (!file.startsWith(CLIENT_DIR)) return null;
  try {
    if (!(await stat(file)).isFile()) return null;
    return { body: await readFile(file), type: TYPES[extname(file)] ?? "application/octet-stream" };
  } catch {
    return null;
  }
}

http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
      if (url.pathname !== "/") {
        const s = await tryStatic(url.pathname);
        if (s) {
          res.writeHead(200, {
            "content-type": s.type,
            "cache-control": url.pathname.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=3600",
          });
          return res.end(s.body);
        }
      }
      const hasBody = req.method !== "GET" && req.method !== "HEAD";
      const request = new Request(url, {
        method: req.method,
        headers: req.headers,
        body: hasBody ? Readable.toWeb(req) : undefined,
        duplex: hasBody ? "half" : undefined,
      });
      const response = await (handler.fetch ?? handler)(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) Readable.fromWeb(response.body).pipe(res);
      else res.end();
    } catch (err) {
      console.error(err);
      res.writeHead(500, { "content-type": "text/plain" });
      res.end("Erreur interne");
    }
  })
  .listen(PORT, "0.0.0.0", () => console.log(`Frontend prêt sur http://0.0.0.0:${PORT}`));
