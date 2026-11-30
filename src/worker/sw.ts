// The service worker: caches the app shell, and serves saved audio (see
// ../app/offline.ts) with byte ranges.
import { AUDIO_CACHE } from "../shared";

declare const self: ServiceWorkerGlobalScope;

const SHELL_CACHE = "bpp-shell-v2";
const SHELL = [
  "./",
  "index.html",
  "css/app.css",
  "js/app.js",
  "img/map.svg",
  "img/intro.webp",
  "img/help.webp",
  "img/thanks.webp",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await cache.addAll(SHELL);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Drop caches from older versions.
      const keep = new Set([SHELL_CACHE, AUDIO_CACHE]);
      for (const key of await caches.keys()) {
        if (!keep.has(key)) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(
    url.pathname.includes("/audio/")
      ? audioResponse(request)
      : shellResponse(event),
  );
});

// Serve from cache straight away and refresh it in the background, so the
// next visit picks up any new version.
async function shellResponse(event: FetchEvent) {
  const cache = await caches.open(SHELL_CACHE);
  const key = event.request.mode === "navigate" ? "index.html" : event.request;
  const cached = await cache.match(key, { ignoreSearch: true });
  const network = fetch(event.request).then((res) => {
    if (res.ok) void cache.put(key, res.clone());
    return res;
  });
  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  return network;
}

/** The inclusive byte range a Range header asks for, or null if unsatisfiable. */
function byteRange(header: string, size: number) {
  const match = /bytes=(\d*)-(\d*)/.exec(header);
  let start = match?.[1] ? Number(match[1]) : 0;
  let end = match?.[2] ? Number(match[2]) : size - 1;
  if (match && !match[1] && match[2]) {
    // "bytes=-500": the last 500 bytes.
    start = size - Number(match[2]);
    end = size - 1;
  }
  if (start >= size || start > end) return null;
  return { start, end: Math.min(end, size - 1) };
}

// Media elements ask for byte ranges, and Safari refuses to play a whole-file
// 200 in reply, so saved audio is sliced into 206 responses here.
async function audioResponse(request: Request) {
  const cache = await caches.open(AUDIO_CACHE);
  const cached = await cache.match(request.url, { ignoreSearch: true });
  if (!cached) return fetch(request);

  const header = request.headers.get("range");
  if (!header) return cached;

  const body = await cached.arrayBuffer();
  const size = body.byteLength;
  const range = byteRange(header, size);
  if (!range) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${size}` },
    });
  }
  const { start, end } = range;
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": cached.headers.get("Content-Type") || "audio/mp4",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  });
}
