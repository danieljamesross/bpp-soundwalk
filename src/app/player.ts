import { showDirections } from "./dialogs";
import { $, announce } from "./dom";
import { AUDIO_URLS, STAGES, stageName } from "./stages";
import { changed, played } from "./state";
import { hideToast, showToast } from "./toast";

const FADE_IN_MS = 500;
const FADE_OUT_MS = 1200;

// One element for every track: once a tap has unlocked it (unlockAudio),
// GPS arrivals can start sounds on it without one.
const audio = $<HTMLAudioElement>("#audio");

/** The stage loaded in the player, playing or paused. */
let current: number | null = null;

/** Whether `stage` (or, without one, any stage) is playing. */
export const isPlaying = (stage?: number) =>
  current !== null &&
  !audio.paused &&
  (stage === undefined || stage === current);

/* ---------- Unlocking ---------- */

/**
 * Mobile browsers only let audio start from a user gesture. Playing a moment
 * of silence on the Begin tap lets GPS arrivals start sounds on their own later.
 */
export function unlockAudio() {
  // A data: URL rather than a blob: one, which would have to be revoked, and
  // Safari is often still reading it then.
  audio.src = `data:audio/wav;base64,${btoa(String.fromCharCode(...silentWav()))}`;
  audio
    .play()
    .then(() => audio.pause())
    .catch(() => {});
}

/** A tenth of a second of 8 kHz, 16-bit mono silence, as a WAV file. */
function silentWav() {
  const rate = 8000;
  const bytes = 1600;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const text = (offset: number, s: string) =>
    [...s].forEach((c, k) => view.setUint8(offset + k, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + bytes, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true); // format chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); // bytes per second
  view.setUint16(32, 2, true); // bytes per sample
  view.setUint16(34, 16, true); // bits per sample
  text(36, "data");
  view.setUint32(40, bytes, true);
  return new Uint8Array(view.buffer);
}

/* ---------- Fading ---------- */

let fadeFrame = 0;

// iOS treats media volume as read-only, so a fade there would only delay the pause.
const canFade = (() => {
  const probe = new Audio();
  probe.volume = 0.5;
  return probe.volume === 0.5;
})();

/**
 * Fades the volume to `target` over `ms`. A newer fade cancels this one, and
 * its promise then never settles.
 */
function fadeTo(target: number, ms: number) {
  cancelAnimationFrame(fadeFrame);
  if (!canFade) {
    audio.volume = target;
    return Promise.resolve();
  }
  const from = audio.volume;
  const t0 = performance.now();
  return new Promise<void>((resolve) => {
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      audio.volume = from + (target - from) * k;
      if (k < 1) fadeFrame = requestAnimationFrame(step);
      else resolve();
    };
    fadeFrame = requestAnimationFrame(step);
  });
}

/* ---------- Playback ---------- */

export async function playStage(stage: number) {
  hideToast();
  if (current !== stage) {
    current = stage;
    audio.src = AUDIO_URLS[stage];
    setMediaSession(stage);
  }
  audio.volume = 0;
  try {
    await audio.play();
  } catch {
    // The browser wants a tap first.
    changed();
    showToast(`Tap play to hear ${stageName(stage)}.`, () => playStage(stage));
    return;
  }
  void fadeTo(1, FADE_IN_MS);
}

async function pause() {
  await fadeTo(0, FADE_OUT_MS);
  audio.pause();
  audio.volume = 1;
}

export function toggleStage(stage: number) {
  if (isPlaying(stage)) void pause();
  else void playStage(stage);
}

function stop() {
  cancelAnimationFrame(fadeFrame);
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  current = null;
  if ("mediaSession" in navigator) navigator.mediaSession.metadata = null;
  changed();
}

/* ---------- Lock screen ---------- */

function setMediaSession(stage: number) {
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: STAGES[stage].title,
    artist: "Beckenham Place Park Soundwalk",
    album: stage === 0 ? "Introduction" : `Stage ${stage}`,
    artwork: [
      { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  });
}

function initMediaSession() {
  if (!("mediaSession" in navigator)) return;
  const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
    ["play", () => current !== null && void playStage(current)],
    ["pause", () => audio.pause()],
    ["stop", stop],
    [
      "seekbackward",
      (d) => {
        audio.currentTime = Math.max(
          0,
          audio.currentTime - (d.seekOffset || 10),
        );
      },
    ],
    [
      "seekforward",
      (d) => {
        audio.currentTime = Math.min(
          audio.duration || 0,
          audio.currentTime + (d.seekOffset || 10),
        );
      },
    ],
    ["seekto", (d) => (audio.currentTime = d.seekTime ?? audio.currentTime)],
    [
      "previoustrack",
      () => current !== null && current > 0 && void playStage(current - 1),
    ],
    [
      "nexttrack",
      () =>
        current !== null &&
        current < STAGES.length - 1 &&
        void playStage(current + 1),
    ],
  ];
  for (const [action, handler] of handlers) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // This browser doesn't support the action.
    }
  }
}

/* ---------- Player bar ---------- */

/** "1:05" */
const clock = (seconds: number) => {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** "1 minute 5 seconds", for screen readers. */
const spoken = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds || 0));
  const m = Math.floor(s / 60);
  const plural = (n: number, unit: string) =>
    `${n} ${unit}${n === 1 ? "" : "s"}`;
  return [m && plural(m, "minute"), plural(s % 60, "second")]
    .filter(Boolean)
    .join(" ");
};

const seek = $<HTMLInputElement>("#player-seek");
let seeking = false;

function renderTime() {
  const duration = audio.duration || 0;
  seek.max = String(Math.floor(duration));
  if (!seeking) seek.value = String(Math.floor(audio.currentTime));
  seek.setAttribute(
    "aria-valuetext",
    `${spoken(audio.currentTime)} of ${spoken(duration)}`,
  );
  $("#player-current").textContent = clock(audio.currentTime);
  $("#player-remaining").textContent =
    `-${clock(duration - audio.currentTime)}`;
}

export function renderPlayer() {
  const player = $("#player");
  player.hidden = current === null;
  document.body.classList.toggle("has-player", !player.hidden);
  player.classList.toggle("is-paused", !isPlaying());
  $("#player-toggle").setAttribute(
    "aria-label",
    isPlaying() ? "Pause" : "Play",
  );
  if (current !== null) $("#player-title").textContent = stageName(current);
}

export function initPlayer() {
  audio.addEventListener("play", changed);
  audio.addEventListener("pause", changed);
  audio.addEventListener("timeupdate", renderTime);
  audio.addEventListener("loadedmetadata", renderTime);
  audio.addEventListener("ended", () => {
    if (current === null) return;
    played.add(current);
    changed();
    // On to the next stage, or the farewell after the last.
    showDirections(current + 1);
  });
  audio.addEventListener("error", () => {
    // Ignore the unlocking silence, and the error from emptying the player.
    if (current === null || !audio.getAttribute("src")?.startsWith("audio/")) {
      return;
    }
    announce(
      `${stageName(current)} could not be loaded. Check your connection, or save the sounds for offline use.`,
    );
  });

  $("#player-toggle").addEventListener("click", () => {
    if (current === null) return;
    if (audio.paused) void playStage(current);
    else void pause();
  });
  $("#player-stop").addEventListener("click", stop);
  $("#player-back").addEventListener("click", () => {
    audio.currentTime = Math.max(0, audio.currentTime - 10);
  });
  seek.addEventListener("input", () => {
    seeking = true;
    $("#player-current").textContent = clock(Number(seek.value));
  });
  seek.addEventListener("change", () => {
    audio.currentTime = Number(seek.value);
    seeking = false;
  });

  initMediaSession();
}
