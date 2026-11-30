// Minimal static server for local testing: serves public/ with byte-range
// support, which Safari needs before it will play audio.
// Usage: node scripts/serve.mjs [port]
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public/", import.meta.url));
const port = Number(process.argv[2] || process.env.PORT || 8080);
/** @type {Record<string, string>} */
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".png": "image/png",
  ".m4a": "audio/mp4",
  ".webmanifest": "application/manifest+json",
};

createServer(async (req, res) => {
  const path = normalize(
    decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname),
  ).replace(/^(\.\.[/\\])+/, "");
  let file = join(root, path);
  if (!file.startsWith(root)) return res.writeHead(403).end();
  let info;
  try {
    info = await stat(file);
    if (info.isDirectory()) {
      file = join(file, "index.html");
      info = await stat(file);
    }
  } catch {
    return res.writeHead(404).end("Not found");
  }

  const headers = {
    "Content-Type": types[extname(file)] || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "no-cache",
  };
  const range = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "");
  if (range) {
    const start = range[1] ? Number(range[1]) : info.size - Number(range[2]);
    const end =
      range[1] && range[2]
        ? Math.min(Number(range[2]), info.size - 1)
        : info.size - 1;
    if (start >= info.size || start > end) {
      return res
        .writeHead(416, { "Content-Range": `bytes */${info.size}` })
        .end();
    }
    res.writeHead(206, {
      ...headers,
      "Content-Range": `bytes ${start}-${end}/${info.size}`,
      "Content-Length": end - start + 1,
    });
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...headers, "Content-Length": info.size });
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Soundwalk on http://localhost:${port}`));
