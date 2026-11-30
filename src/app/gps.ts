import { $, announce } from "./dom";
import { isPlaying, playStage } from "./player";
import { STAGES, stageName } from "./stages";
import { changed, triggered } from "./state";
import { showToast } from "./toast";

/** Fixes less accurate than this, in metres, are ignored. */
const MIN_ACCURACY_M = 60;

let watch: number | null = null;
let wakeLock: WakeLockSentinel | null = null;

export const gpsOn = () => watch !== null;

/** Great-circle distance in metres (haversine). */
export function distanceM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
) {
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

/**
 * What a fix means: the stage it arrives at, if any, and the status to show.
 * `reached` says which stages have already been triggered.
 */
export function locate(
  {
    latitude,
    longitude,
    accuracy,
  }: Pick<GeolocationCoordinates, "latitude" | "longitude" | "accuracy">,
  reached: (stage: number) => boolean,
): { arrived: number | null; status: string } {
  if (accuracy > MIN_ACCURACY_M) {
    return {
      arrived: null,
      status: `Waiting for a more accurate location (within ${Math.round(accuracy)} m)…`,
    };
  }
  const distances = STAGES.map((s) =>
    distanceM(latitude, longitude, s.lat, s.lon),
  );
  const arrivedAt = STAGES.findIndex(
    (s, i) => distances[i] < s.radius && !reached(i),
  );
  const arrived = arrivedAt === -1 ? null : arrivedAt;

  const next = STAGES.findIndex((_, i) => i !== arrived && !reached(i));
  if (next === -1)
    return { arrived, status: "GPS on. You’ve reached every stage." };
  const d = distances[next];
  if (d > 2000) {
    return {
      arrived,
      status: `GPS on. You’re ${(d / 1000).toFixed(1)}\u00a0km from the park. Tap the numbered stages to listen from anywhere.`,
    };
  }
  const where = next === 0 ? "The start, by The Mansion," : `Stage ${next}`;
  return {
    arrived,
    status: `GPS on. ${where} is about ${Math.round(d / 5) * 5}\u00a0m away.`,
  };
}

function setStatus(text: string) {
  $("#gps-status").textContent = text;
}

function onPosition({ coords }: GeolocationPosition) {
  const { arrived, status } = locate(coords, (i) => triggered.has(i));
  if (arrived !== null) arrive(arrived);
  setStatus(status);
}

function arrive(stage: number) {
  triggered.add(stage);
  navigator.vibrate?.(300);
  if (isPlaying() && !isPlaying(stage)) {
    // Don't cut off another stage: ask first.
    showToast(`You’ve reached ${stageName(stage)}.`, () => playStage(stage));
  } else if (!isPlaying(stage)) {
    announce(`You’ve reached ${stageName(stage)}. Now playing.`);
    void playStage(stage);
  }
}

function onError(error: GeolocationPositionError) {
  if (error.code === error.PERMISSION_DENIED) {
    stopGps(
      "Location access is blocked, so sounds won’t start by themselves. Tap the numbered stages on the map to play them, or allow location in your browser settings and tap the compass.",
    );
  } else if (error.code === error.TIMEOUT) {
    setStatus("Still looking for a GPS signal… Open sky helps.");
  } else {
    setStatus(
      "Your location isn’t available right now. Tap the numbered stages to play them.",
    );
  }
}

export function startGps() {
  if (!("geolocation" in navigator)) {
    setStatus(
      "This browser can’t use GPS. Tap the numbered stages on the map to play each sound.",
    );
    return;
  }
  if (watch !== null) return;
  setStatus("Finding your location…");
  watch = navigator.geolocation.watchPosition(onPosition, onError, {
    enableHighAccuracy: true,
    maximumAge: 3000,
    timeout: 30000,
  });
  void requestWakeLock();
  changed();
}

function stopGps(
  message = "GPS is off. Tap the compass to turn it back on, or tap the numbered stages to play them.",
) {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
  void wakeLock?.release();
  wakeLock = null;
  setStatus(message);
  changed();
}

export function toggleGps() {
  if (watch === null) {
    startGps();
    announce("GPS on. The soundwalk should now work automatically.");
  } else {
    stopGps();
    announce("GPS off.");
  }
}

// Browsers pause location tracking when the screen locks, so keep it awake
// while GPS is on. The lock is lost whenever the page is hidden.
async function requestWakeLock() {
  if (!("wakeLock" in navigator) || wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => {
      wakeLock = null;
    });
  } catch {
    // Denied, or the page isn't visible.
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && watch !== null)
    void requestWakeLock();
});
