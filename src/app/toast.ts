import { $, announce, WIDE } from "./dom";

// A prompt with a Play button: when an arrival would interrupt another sound,
// or the browser refused to start one without a tap.

let onPlay: (() => void) | null = null;

export function showToast(text: string, play: () => void) {
  onPlay = play;
  $("#toast-text").textContent = text;
  const toast = $("#toast");
  toast.hidden = false;
  // In the sidebar it can be out of view.
  if (WIDE.matches) toast.scrollIntoView({ block: "nearest" });
  announce(text);
}

export function hideToast() {
  $("#toast").hidden = true;
  onPlay = null;
}

export function initToast() {
  $("#toast-play").addEventListener("click", () => onPlay?.());
  $("#toast-dismiss").addEventListener("click", hideToast);
}
