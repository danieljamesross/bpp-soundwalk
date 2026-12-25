import { openSheet, showDirections } from "./dialogs";
import { $, onActivate } from "./dom";
import { gpsOn, toggleGps } from "./gps";
import { isPlaying, toggleStage } from "./player";
import { STAGES, stageName } from "./stages";
import { played, subscribe } from "./state";

// The map is the original SVG, loaded inline so its groups can be buttons.
// Each stage has an "off" group (the numbered button), an "on" group drawn
// over it while it plays, and (bar the first) a signpost for directions.
type Groups = {
  off: (SVGElement | null)[];
  on: (SVGElement | null)[];
  signs: (SVGElement | null)[];
  compass: SVGElement | null;
};
let groups: Groups | null = null;

export async function loadMap() {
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
  if (!svg) return;
  svg.removeAttribute("id");
  svg.setAttribute("role", "group");
  svg.setAttribute(
    "aria-label",
    "Map of the soundwalk route through Beckenham Place Park",
  );

  const pick = (selector: string) => svg.querySelector<SVGElement>(selector);
  const help = pick(".Helpcss");
  const credits = pick(".Creditscss");
  const website = pick(".Websitecss");
  const found: Groups = {
    off: STAGES.map((_, i) => pick(`.offButt${i}css`)),
    on: STAGES.map((_, i) => pick(`.onButt${i}css`)),
    signs: STAGES.map((_, i) => (i > 0 ? pick(`.dirbutt${i}`) : null)),
    compass: pick(".compass"),
  };

  // Reorder so keyboard focus follows the walk: help, credits, compass, then
  // each stage preceded by its directions sign. These groups don't overlap,
  // so the paint order change is invisible.
  const ordered = [
    help,
    credits,
    found.compass,
    ...STAGES.flatMap((_, i) => [found.signs[i], found.off[i], found.on[i]]),
    website,
  ].filter((group) => group !== null);
  const interactive = new Set<Element>(ordered);
  for (const child of svg.children) {
    if (!interactive.has(child) && child.tagName !== "style") {
      child.setAttribute("aria-hidden", "true");
    }
  }
  svg.append(...ordered);

  makeButton(help, "Instructions", () => openSheet("#help"));
  makeButton(credits, "Credits", () => openSheet("#credits"));
  makeButton(found.compass, "GPS automatic playback", toggleGps);
  if (website) {
    website.setAttribute("role", "link");
    website.setAttribute("tabindex", "0");
    website.setAttribute("aria-label", "bppsoundwalk.org (opens in a new tab)");
    onActivate(website, () =>
      window.open("http://www.bppsoundwalk.org/", "_blank", "noopener"),
    );
  }
  STAGES.forEach((_, i) => {
    // Labelled as they play, by render().
    makeButton(found.off[i], "", () => toggleStage(i));
    // The "on" group covers the button while it plays; a duplicate for
    // pointers only.
    found.on[i]?.setAttribute("aria-hidden", "true");
    found.on[i]?.addEventListener("click", () => toggleStage(i));
    makeButton(found.signs[i], `Directions to stage ${i}`, () =>
      showDirections(i),
    );
  });

  groups = found;
  container.removeAttribute("aria-busy");
  render();
  subscribe(render);
}

function makeButton(
  group: SVGElement | null,
  label: string,
  action: () => void,
) {
  if (!group) return;
  group.setAttribute("role", "button");
  group.setAttribute("tabindex", "0");
  if (label) group.setAttribute("aria-label", label);
  onActivate(group, action);
  // Outlines on SVG groups are unreliable in Safari, so the focus ring is a class.
  group.addEventListener("focus", () => {
    if (group.matches(":focus-visible")) group.classList.add("is-focused");
  });
  group.addEventListener("blur", () => group.classList.remove("is-focused"));
}

function render() {
  if (!groups) return;
  STAGES.forEach((_, i) => {
    const on = isPlaying(i);
    groups?.off[i]?.setAttribute(
      "aria-label",
      `${on ? "Pause" : "Play"} ${stageName(i)}${played.has(i) ? " (played)" : ""}`,
    );
    groups?.on[i]?.classList.toggle("is-on", on);
  });
  groups.compass?.classList.toggle("is-off", !gpsOn());
  groups.compass?.setAttribute("aria-pressed", String(gpsOn()));
}
