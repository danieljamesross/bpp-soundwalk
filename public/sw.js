const SHELL_CACHE = "bpp-shell-v2";
const AUDIO_CACHE = "bpp-audio-v1";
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
    caches
      .open(SHELL_CACHE)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL_CACHE, AUDIO_CACHE]);
      for (const key of await caches.keys())
        if (!keep.has(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname.includes("/audio/")) {
    event.respondWith(audioResponse(request));
  } else {
    event.respondWith(shellResponse(event));
  }
});

// Serve from cache straight away and refresh it in the background, so the
// next visit picks up any new version.
async function shellResponse(event) {
  const cache = await caches.open(SHELL_CACHE);
  const key = event.request.mode === "navigate" ? "index.html" : event.request;
  const cached = await cache.match(key, { ignoreSearch: true });
  const network = fetch(event.request).then((res) => {
    if (res.ok) cache.put(key, res.clone());
    return res;
  });
  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  return network;
}

// Media elements ask for byte ranges, and Safari refuses to play a whole-file
// 200 in reply, so saved audio is sliced into 206 responses here.
async function audioResponse(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const cached = await cache.match(request.url, { ignoreSearch: true });
  if (!cached) return fetch(request);

  const range = request.headers.get("range");
  if (!range) return cached;

  const body = await cached.arrayBuffer();
  const size = body.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  let start = m && m[1] ? Number(m[1]) : 0;
  let end = m && m[2] ? Number(m[2]) : size - 1;
  if (m && !m[1] && m[2]) {
    start = size - Number(m[2]);
    end = size - 1;
  }
  if (start >= size || start > end) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${size}` },
    });
  }
  end = Math.min(end, size - 1);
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
