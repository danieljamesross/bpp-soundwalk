const STAGES = [
  { title: "Introduction", lat: 51.418608, lon: -0.018684, radius: 25 },
  { title: "Park Life", lat: 51.417941, lon: -0.01808, radius: 25 },
  { title: "Wildlife & Nature", lat: 51.416481, lon: -0.0189121, radius: 30 },
  { title: "Golf", lat: 51.4154205, lon: -0.0166565, radius: 25 },
  {
    title: "Mysterious Hand Carving",
    lat: 51.4155577,
    lon: -0.0142331,
    radius: 35,
  },
  { title: "Estonia Day", lat: 51.415451, lon: -0.015084, radius: 35 },
  { title: "Loss", lat: 51.4174118, lon: -0.0123051, radius: 35 },
  { title: "Childhood", lat: 51.4185181, lon: -0.0119975, radius: 25 },
  { title: "War", lat: 51.4192772, lon: -0.0149771, radius: 25 },
  { title: "Lost Dog", lat: 51.4196358, lon: -0.0170462, radius: 25 },
];

// DIRECTIONS[n] leads the walker to stage n; the last entry follows the final stage.
const DIRECTIONS = [
  null,
  ["From the back of The Mansion take the path to the big oak tree."],
  ["Head south (diagonally right) across the grass to the big, fallen log."],
  [
    "Turn left at the log and walk between two trees. Keep the line of trees on your left with The Mansion behind you.",
    "At the metal fence turn diagonally left and head into the woods.",
    "Look for a large oak by a dip in the ground.",
  ],
  [
    "Continue in the same direction, across the grass, to a bench beyond the next set of trees.",
  ],
  [
    "Turn left at the bench, keeping the line of trees on your right.",
    "Take the first path on the right just past the Foxgrove building.",
  ],
  ["Continue along the path until you hit a T junction."],
  [
    "Turn left along the path.",
    "Continue along it as it bears to the right, away from The Mansion.",
  ],
  [
    "Turn left along the path which has metal fencing on either side.",
    "Stay on it as it becomes tarmac and head downhill to the little bridge.",
  ],
  [
    "Continue along the path and head to the walled gardens, passing the squirrel on your right.",
  ],
  [
    "You have completed the Beckenham Place Park Soundwalk.",
    "We hope you enjoyed it. Please tell your friends!",
  ],
];

const AUDIO_URLS = STAGES.map((_, i) => `audio/${i}.m4a`);
const AUDIO_CACHE = "bpp-audio-v1";
const MIN_ACCURACY_M = 60;
const FADE_IN_MS = 500;
const FADE_OUT_MS = 1200;

// Keep in step with the two-column media query in app.css.
const WIDE = matchMedia(
  "(min-width: 900px), (orientation: landscape) and (min-width: 640px)",
);

const $ = (sel) => document.querySelector(sel);
const audio = $("#audio");
const announcer = $("#announcer");

const state = {
  current: null,
  gpsWatch: null,
  wakeLock: null,
  triggered: new Set(loadList("triggered")),
  played: new Set(loadList("played")),
  pendingStage: null,
};

const stageName = (i) =>
  i === 0 ? "Introduction" : `Stage ${i}: ${STAGES[i].title}`;

function loadList(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

function saveList(key, set) {
  try {
    sessionStorage.setItem(key, JSON.stringify([...set]));
  } catch {
    /* storage unavailable */
  }
}

function announce(text) {
  announcer.textContent = "";
  requestAnimationFrame(() => {
    announcer.textContent = text;
  });
}

/* ---------- Screens ---------- */

function begin() {
  unlockAudio();
  $("#intro").hidden = true;
  $("#walk").hidden = false;
  document.body.classList.add("walking");
  document.querySelector('meta[name="theme-color"]').content = "#98B3AD";
  $("#walk-title").focus?.();
  startGps();
}

// Mobile browsers only let audio start from a user gesture. Playing a moment of
// silence on the Begin tap lets GPS arrivals start sounds on their own later.
function unlockAudio() {
  const rate = 8000;
  const samples = 800;
  const buf = new ArrayBuffer(44 + samples * 2);
  const v = new DataView(buf);
  const str = (o, s) =>
    [...s].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples * 2, true);
  str(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples * 2, true);
  // A data: URL rather than a blob: one, which would have to be revoked, and
  // Safari is often still reading it then.
  audio.src = `data:audio/wav;base64,${btoa(String.fromCharCode(...new Uint8Array(buf)))}`;
  audio
    .play()
    .then(() => audio.pause())
    .catch(() => {});
}

function addSwipeToClose(el, onSwipe) {
  let x0 = null;
  let y0 = null;
  el.addEventListener(
    "touchstart",
    (e) => {
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
    },
    { passive: true },
  );
  el.addEventListener(
    "touchend",
    (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      const dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 80 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe();
    },
    { passive: true },
  );
}

/* ---------- Map ---------- */

const mapEls = { off: [], on: [], dir: [], compass: null };

async function loadMap() {
  const container = $("#map");
  try {
    const res = await fetch("img/map.svg");
    container.innerHTML = await res.text();
  } catch {
    container.innerHTML =
      '<p class="map-loading">The map could not be loaded. You can still use the stage list below.</p>';
    container.removeAttribute("aria-busy");
    return;
  }
  const svg = container.querySelector("svg");
  svg.removeAttribute("id");
  svg.setAttribute("role", "group");
  svg.setAttribute(
    "aria-label",
    "Map of the soundwalk route through Beckenham Place Park",
  );

  const pick = (sel) => svg.querySelector(sel);
  const help = pick(".Helpcss");
  const credits = pick(".Creditscss");
  const compass = pick(".compass");
  const website = pick(".Websitecss");

  for (let i = 0; i < STAGES.length; i++) {
    mapEls.off[i] = pick(`.offButt${i}css`);
    mapEls.on[i] = pick(`.onButt${i}css`);
    if (i > 0) mapEls.dir[i] = pick(`.dirbutt${i}`);
  }
  mapEls.compass = compass;

  // Reorder so keyboard focus follows the walk: help, credits, compass, then
  // each stage preceded by its directions sign. These groups don't overlap,
  // so the paint order change is invisible.
  const ordered = [help, credits, compass];
  STAGES.forEach((_, i) =>
    ordered.push(mapEls.dir[i], mapEls.off[i], mapEls.on[i]),
  );
  ordered.push(website);
  const interactive = new Set(ordered.filter(Boolean));
  for (const child of [...svg.children]) {
    if (!interactive.has(child) && child.tagName !== "style")
      child.setAttribute("aria-hidden", "true");
  }
  ordered.filter(Boolean).forEach((el) => svg.appendChild(el));

  makeButton(help, "Instructions", () => openSheet("#help"));
  makeButton(credits, "Credits", () => openSheet("#credits"));
  makeButton(compass, "GPS", toggleGps);
  website.setAttribute("role", "link");
  website.setAttribute("tabindex", "0");
  website.setAttribute("aria-label", "bppsoundwalk.org (opens in a new tab)");
  activate(website, () =>
    window.open("http://www.bppsoundwalk.org/", "_blank", "noopener"),
  );

  STAGES.forEach((_, i) => {
    makeButton(mapEls.off[i], "", () => toggleStage(i));
    const on = mapEls.on[i];
    on.setAttribute("aria-hidden", "true");
    on.addEventListener("click", () => toggleStage(i));
    if (mapEls.dir[i])
      makeButton(mapEls.dir[i], `Directions to stage ${i}`, () =>
        showDirections(i),
      );
  });

  container.removeAttribute("aria-busy");
  render();
}

function activate(el, fn) {
  el.addEventListener("click", fn);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  });
}

function makeButton(el, label, fn) {
  if (!el) return;
  el.setAttribute("role", "button");
  el.setAttribute("tabindex", "0");
  if (label) el.setAttribute("aria-label", label);
  activate(el, fn);
  // Outlines on SVG groups are unreliable in Safari, so the focus ring is a class.
  el.addEventListener(
    "focus",
    () => el.matches(":focus-visible") && el.classList.add("is-focused"),
  );
  el.addEventListener("blur", () => el.classList.remove("is-focused"));
}

/* ---------- Stage list ---------- */

function buildStageList() {
  const list = $("#stage-list");
  STAGES.forEach((stage, i) => {
    const li = document.createElement("li");
    const name = document.createElement("span");
    name.className = "stage-name";
    name.textContent = i === 0 ? "Introduction" : `${i}. ${stage.title}`;
    const status = document.createElement("small");
    status.dataset.status = i;
    name.append(status);

    const play = document.createElement("button");
    play.type = "button";
    play.className = "button button-secondary";
    play.dataset.play = i;
    play.textContent = "Play";
    play.setAttribute("aria-pressed", "false");
    play.setAttribute("aria-label", `Play ${stageName(i)}`);
    play.addEventListener("click", () => toggleStage(i));

    li.append(name, play);
    if (i > 0) {
      const dir = document.createElement("button");
      dir.type = "button";
      dir.className = "button button-close";
      dir.textContent = "Directions";
      dir.setAttribute("aria-label", `Directions to stage ${i}`);
      dir.addEventListener("click", () => showDirections(i));
      li.append(dir);
    }
    list.append(li);
  });
}

/* ---------- Rendering ---------- */

function render() {
  const playing = state.current !== null && !audio.paused;
  STAGES.forEach((_, i) => {
    const isOn = playing && state.current === i;
    const label = `${isOn ? "Pause" : "Play"} ${stageName(i)}${state.played.has(i) ? " (played)" : ""}`;
    mapEls.off[i]?.setAttribute("aria-label", label);
    mapEls.on[i]?.classList.toggle("is-on", isOn);
    const btn = document.querySelector(`[data-play="${i}"]`);
    if (btn) {
      btn.textContent = isOn ? "Pause" : "Play";
      btn.setAttribute("aria-pressed", String(isOn));
      btn.setAttribute(
        "aria-label",
        `${isOn ? "Pause" : "Play"} ${stageName(i)}`,
      );
    }
    const status = document.querySelector(`[data-status="${i}"]`);
    if (status)
      status.textContent = isOn
        ? "Now playing"
        : state.played.has(i)
          ? "Played"
          : "";
  });

  const gpsOn = state.gpsWatch !== null;
  mapEls.compass?.classList.toggle("is-off", !gpsOn);
  mapEls.compass?.setAttribute("aria-pressed", String(gpsOn));
  mapEls.compass?.setAttribute("aria-label", "GPS automatic playback");

  const player = $("#player");
  player.hidden = state.current === null;
  document.body.classList.toggle("has-player", !player.hidden);
  player.classList.toggle("is-paused", !playing);
  $("#player-toggle").setAttribute("aria-label", playing ? "Pause" : "Play");
  if (state.current !== null)
    $("#player-title").textContent = stageName(state.current);
}

/* ---------- Audio ---------- */

let fadeFrame = 0;

// iOS treats media volume as read-only, so a fade there would only delay the pause.
const canFade = (() => {
  const probe = new Audio();
  probe.volume = 0.5;
  return probe.volume === 0.5;
})();

function fadeTo(target, ms) {
  cancelAnimationFrame(fadeFrame);
  if (!canFade) {
    audio.volume = target;
    return Promise.resolve();
  }
  const from = audio.volume;
  const t0 = performance.now();
  return new Promise((resolve) => {
    const step = (t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      audio.volume = from + (target - from) * k;
      if (k < 1) fadeFrame = requestAnimationFrame(step);
      else resolve();
    };
    fadeFrame = requestAnimationFrame(step);
  });
}

async function playStage(i) {
  hideToast();
  if (state.current !== i) {
    state.current = i;
    audio.src = AUDIO_URLS[i];
    setMediaSession(i);
  }
  audio.volume = 0;
  try {
    await audio.play();
  } catch {
    render();
    showToast(`Tap play to hear ${stageName(i)}.`, i);
    return;
  }
  fadeTo(1, FADE_IN_MS);
}

// If a play starts during the fade, fadeTo cancels this fade and the promise
// never settles, so the pause is skipped.
async function pauseStage() {
  await fadeTo(0, FADE_OUT_MS);
  audio.pause();
  audio.volume = 1;
}

function toggleStage(i) {
  if (state.current === i && !audio.paused) pauseStage();
  else playStage(i);
}

function stopPlayer() {
  cancelAnimationFrame(fadeFrame);
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  state.current = null;
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
  render();
}

function setMediaSession(i) {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: STAGES[i].title,
    artist: "Beckenham Place Park Soundwalk",
    album: i === 0 ? "Introduction" : `Stage ${i}`,
    artwork: [
      { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  });
}

function initMediaSession() {
  if (!("mediaSession" in navigator)) return;
  const ms = navigator.mediaSession;
  const handlers = {
    play: () => state.current !== null && playStage(state.current),
    pause: () => audio.pause(),
    stop: stopPlayer,
    seekbackward: (d) => {
      audio.currentTime = Math.max(0, audio.currentTime - (d.seekOffset || 10));
    },
    seekforward: (d) => {
      audio.currentTime = Math.min(
        audio.duration || 0,
        audio.currentTime + (d.seekOffset || 10),
      );
    },
    seekto: (d) => {
      audio.currentTime = d.seekTime;
    },
    previoustrack: () => state.current > 0 && playStage(state.current - 1),
    nexttrack: () =>
      state.current !== null &&
      state.current < STAGES.length - 1 &&
      playStage(state.current + 1),
  };
  for (const [action, fn] of Object.entries(handlers)) {
    try {
      ms.setActionHandler(action, fn);
    } catch {
      /* unsupported action */
    }
  }
}

const fmt = (s) => {
  if (!Number.isFinite(s)) s = 0;
  s = Math.max(0, Math.round(s));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const spoken = (s) => {
  s = Math.max(0, Math.round(s || 0));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return [
    m && `${m} minute${m === 1 ? "" : "s"}`,
    `${sec} second${sec === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" ");
};

let seeking = false;

function updateTime() {
  const seek = $("#player-seek");
  const dur = audio.duration || 0;
  seek.max = Math.floor(dur);
  if (!seeking) seek.value = Math.floor(audio.currentTime);
  seek.setAttribute(
    "aria-valuetext",
    `${spoken(audio.currentTime)} of ${spoken(dur)}`,
  );
  $("#player-current").textContent = fmt(audio.currentTime);
  $("#player-remaining").textContent = `-${fmt(dur - audio.currentTime)}`;
}

function initPlayer() {
  audio.addEventListener("play", render);
  audio.addEventListener("pause", render);
  audio.addEventListener("timeupdate", updateTime);
  audio.addEventListener("loadedmetadata", updateTime);
  audio.addEventListener("ended", () => {
    const i = state.current;
    if (i === null) return;
    state.played.add(i);
    saveList("played", state.played);
    render();
    if (i + 1 < DIRECTIONS.length) showDirections(i + 1);
  });
  audio.addEventListener("error", () => {
    if (
      state.current === null ||
      !audio.getAttribute("src")?.startsWith("audio/")
    )
      return;
    announce(
      `${stageName(state.current)} could not be loaded. Check your connection, or save the sounds for offline use.`,
    );
  });

  $("#player-toggle").addEventListener("click", () => {
    if (state.current === null) return;
    if (audio.paused) playStage(state.current);
    else pauseStage();
  });
  $("#player-stop").addEventListener("click", stopPlayer);
  $("#player-back").addEventListener("click", () => {
    audio.currentTime = Math.max(0, audio.currentTime - 10);
  });

  const seek = $("#player-seek");
  seek.addEventListener("input", () => {
    seeking = true;
    $("#player-current").textContent = fmt(+seek.value);
  });
  seek.addEventListener("change", () => {
    audio.currentTime = +seek.value;
    seeking = false;
  });
}

/* ---------- Directions, sheets, toast ---------- */

function showDirections(n) {
  const last = n === DIRECTIONS.length - 1;
  $("#directions-title").textContent = last
    ? "Well done!"
    : `Directions to stage ${n}`;
  const body = $("#directions-body");
  body.replaceChildren(
    ...DIRECTIONS[n].map((t) =>
      Object.assign(document.createElement("p"), { textContent: t }),
    ),
  );
  const dlg = $("#directions");
  if (!dlg.open) dlg.showModal();
}

function openSheet(sel) {
  const dlg = $(sel);
  dlg.showModal();
  dlg.scrollTop = 0;
}

function showToast(text, stage) {
  state.pendingStage = stage;
  $("#toast-text").textContent = text;
  $("#toast").hidden = false;
  if (WIDE.matches) $("#toast").scrollIntoView({ block: "nearest" });
  announce(text);
}

function hideToast() {
  $("#toast").hidden = true;
  state.pendingStage = null;
}

/* ---------- GPS ---------- */

function distanceM(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const a =
    0.5 -
    Math.cos((lat2 - lat1) * rad) / 2 +
    (Math.cos(lat1 * rad) *
      Math.cos(lat2 * rad) *
      (1 - Math.cos((lon2 - lon1) * rad))) /
      2;
  return 6371000 * 2 * Math.asin(Math.sqrt(a));
}

function setGpsStatus(text) {
  $("#gps-status").textContent = text;
}

function startGps() {
  if (!("geolocation" in navigator)) {
    setGpsStatus(
      "This browser can’t use GPS. Tap the numbered stages on the map to play each sound.",
    );
    return;
  }
  if (state.gpsWatch !== null) return;
  setGpsStatus("Finding your location…");
  state.gpsWatch = navigator.geolocation.watchPosition(onPosition, onGpsError, {
    enableHighAccuracy: true,
    maximumAge: 3000,
    timeout: 30000,
  });
  requestWakeLock();
  render();
}

function stopGps(
  message = "GPS is off. Tap the compass to turn it back on, or tap the numbered stages to play them.",
) {
  if (state.gpsWatch !== null) navigator.geolocation.clearWatch(state.gpsWatch);
  state.gpsWatch = null;
  releaseWakeLock();
  setGpsStatus(message);
  render();
}

function toggleGps() {
  if (state.gpsWatch === null) {
    startGps();
    announce("GPS on. The soundwalk should now work automatically.");
  } else {
    stopGps();
    announce("GPS off.");
  }
}

function onPosition({ coords }) {
  const { latitude, longitude, accuracy } = coords;
  const dists = STAGES.map((s) => distanceM(latitude, longitude, s.lat, s.lon));

  if (accuracy > MIN_ACCURACY_M) {
    setGpsStatus(
      `Waiting for a more accurate location (within ${Math.round(accuracy)} m)…`,
    );
    return;
  }

  const arrived = STAGES.findIndex(
    (s, i) => dists[i] < s.radius && !state.triggered.has(i),
  );
  if (arrived !== -1) arrive(arrived);

  const remaining = STAGES.map((_, i) => i).filter(
    (i) => !state.triggered.has(i),
  );
  if (!remaining.length) {
    setGpsStatus("GPS on. You’ve reached every stage.");
    return;
  }
  const next = remaining[0];
  const d = dists[next];
  if (d > 2000) {
    setGpsStatus(
      `GPS on. You’re ${(d / 1000).toFixed(1)}\u00a0km from the park. Tap the numbered stages to listen from anywhere.`,
    );
  } else {
    setGpsStatus(
      `GPS on. ${next === 0 ? "The start, by The Mansion," : `Stage ${next}`} is about ${Math.round(d / 5) * 5}\u00a0m away.`,
    );
  }
}

function arrive(i) {
  state.triggered.add(i);
  saveList("triggered", state.triggered);
  navigator.vibrate?.(300);
  const busy = state.current !== null && state.current !== i && !audio.paused;
  if (busy) {
    showToast(`You’ve reached ${stageName(i)}.`, i);
  } else if (state.current !== i || audio.paused) {
    announce(`You’ve reached ${stageName(i)}. Now playing.`);
    playStage(i);
  }
}

function onGpsError(err) {
  if (err.code === err.PERMISSION_DENIED) {
    stopGps(
      "Location access is blocked, so sounds won’t start by themselves. Tap the numbered stages on the map to play them, or allow location in your browser settings and tap the compass.",
    );
  } else if (err.code === err.TIMEOUT) {
    setGpsStatus("Still looking for a GPS signal… Open sky helps.");
  } else {
    setGpsStatus(
      "Your location isn’t available right now. Tap the numbered stages to play them.",
    );
  }
}

async function requestWakeLock() {
  if (!("wakeLock" in navigator) || state.wakeLock) return;
  try {
    state.wakeLock = await navigator.wakeLock.request("screen");
    state.wakeLock.addEventListener("release", () => {
      state.wakeLock = null;
    });
  } catch {
    /* denied or not visible */
  }
}

function releaseWakeLock() {
  state.wakeLock?.release();
  state.wakeLock = null;
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && state.gpsWatch !== null)
    requestWakeLock();
});

/* ---------- Offline ---------- */

async function initOffline() {
  if (!("serviceWorker" in navigator) || !("caches" in window)) return;
  try {
    await navigator.serviceWorker.register("sw.js");
  } catch {
    return;
  }
  document.querySelectorAll("[data-offline]").forEach((el) => {
    el.hidden = false;
  });
  document
    .querySelectorAll("[data-save-offline]")
    .forEach((b) => b.addEventListener("click", saveOffline));
  const cache = await caches.open(AUDIO_CACHE);
  const have = await Promise.all(AUDIO_URLS.map((u) => cache.match(u)));
  if (have.every(Boolean))
    setOfflineStatus("Sounds saved. The walk will work without signal.", true);
}

function setOfflineStatus(text, done = false) {
  document.querySelectorAll("[data-offline-status]").forEach((el) => {
    el.textContent = text;
  });
  document.querySelectorAll("[data-save-offline]").forEach((b) => {
    b.disabled = !done && text !== "" && !text.startsWith("Saving failed");
    if (done) b.hidden = true;
  });
}

async function saveOffline() {
  const cache = await caches.open(AUDIO_CACHE);
  try {
    navigator.storage?.persist?.();
    for (let i = 0; i < AUDIO_URLS.length; i++) {
      setOfflineStatus(`Saving sounds… ${i} of ${AUDIO_URLS.length}`);
      if (await cache.match(AUDIO_URLS[i])) continue;
      const res = await fetch(AUDIO_URLS[i], { cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      await cache.put(AUDIO_URLS[i], res);
    }
    setOfflineStatus("Sounds saved. The walk will work without signal.", true);
    announce("All sounds saved for offline use.");
  } catch {
    setOfflineStatus("Saving failed. Check your connection and try again.");
  }
}

/* ---------- Start ---------- */

function init() {
  buildStageList();
  initPlayer();
  initMediaSession();
  loadMap();
  initOffline();

  // There's room for the stage list beside the map, so open it there.
  const syncStagesPanel = () => {
    $("#stages-panel").open = WIDE.matches;
  };
  syncStagesPanel();
  WIDE.addEventListener("change", syncStagesPanel);

  $("#begin").addEventListener("click", begin);
  addSwipeToClose($("#intro"), () => {
    if (!$("#intro").hidden) begin();
  });
  for (const sel of ["#help", "#credits"]) {
    const dlg = $(sel);
    addSwipeToClose(dlg, () => dlg.close());
  }
  $("#toast-play").addEventListener(
    "click",
    () => state.pendingStage !== null && playStage(state.pendingStage),
  );
  $("#toast-dismiss").addEventListener("click", hideToast);
}

init();
