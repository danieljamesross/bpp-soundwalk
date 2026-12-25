import { AUDIO_CACHE } from "../shared";
import { $$, announce } from "./dom";
import { AUDIO_URLS } from "./stages";

// "Save sounds for offline use": the service worker caches the app itself,
// and this stores every track so the walk works without signal.

type Progress = "saving" | "saved" | "failed";

const SAVED = "Sounds saved. The walk will work without signal.";

/** Shows `text` beside both save buttons (intro and sidebar). */
function setStatus(text: string, progress: Progress) {
  for (const status of $$("[data-offline-status]")) status.textContent = text;
  for (const button of $$<HTMLButtonElement>("[data-save-offline]")) {
    button.disabled = progress === "saving";
    button.hidden = progress === "saved";
  }
}

async function saveSounds() {
  const cache = await caches.open(AUDIO_CACHE);
  try {
    void navigator.storage?.persist?.();
    for (const [i, url] of AUDIO_URLS.entries()) {
      setStatus(`Saving sounds… ${i} of ${AUDIO_URLS.length}`, "saving");
      if (await cache.match(url)) continue;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      await cache.put(url, res);
    }
    setStatus(SAVED, "saved");
    announce("All sounds saved for offline use.");
  } catch {
    setStatus("Saving failed. Check your connection and try again.", "failed");
  }
}

export async function initOffline() {
  if (!("serviceWorker" in navigator) || !("caches" in window)) return;
  try {
    await navigator.serviceWorker.register("sw.js");
  } catch {
    return;
  }
  for (const element of $$("[data-offline]")) element.hidden = false;
  for (const button of $$("[data-save-offline]")) {
    button.addEventListener("click", () => void saveSounds());
  }
  const cache = await caches.open(AUDIO_CACHE);
  const saved = await Promise.all(AUDIO_URLS.map((url) => cache.match(url)));
  if (saved.every(Boolean)) setStatus(SAVED, "saved");
}
