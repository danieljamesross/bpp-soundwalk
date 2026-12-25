import { showDirections } from "./dialogs";
import { $ } from "./dom";
import { isPlaying, toggleStage } from "./player";
import { STAGES, stageName } from "./stages";
import { played, subscribe } from "./state";

// A text list repeating every control on the map, with large touch targets.

const rows: { play: HTMLButtonElement; status: HTMLElement }[] = [];

function button(
  className: string,
  text: string,
  label: string,
  action: () => void,
) {
  const element = document.createElement("button");
  element.type = "button";
  element.className = `button ${className}`;
  element.textContent = text;
  element.setAttribute("aria-label", label);
  element.addEventListener("click", action);
  return element;
}

export function buildStageList() {
  const list = $("#stage-list");
  STAGES.forEach((stage, i) => {
    const item = document.createElement("li");
    const name = document.createElement("span");
    name.className = "stage-name";
    name.textContent = i === 0 ? "Introduction" : `${i}. ${stage.title}`;
    const status = document.createElement("small");
    name.append(status);

    const play = button(
      "button-secondary",
      "Play",
      `Play ${stageName(i)}`,
      () => toggleStage(i),
    );
    item.append(name, play);
    if (i > 0) {
      item.append(
        button("button-close", "Directions", `Directions to stage ${i}`, () =>
          showDirections(i),
        ),
      );
    }
    list.append(item);
    rows.push({ play, status });
  });
  render();
  subscribe(render);
}

function render() {
  rows.forEach(({ play, status }, i) => {
    const on = isPlaying(i);
    play.textContent = on ? "Pause" : "Play";
    play.setAttribute("aria-pressed", String(on));
    play.setAttribute("aria-label", `${on ? "Pause" : "Play"} ${stageName(i)}`);
    status.textContent = on ? "Now playing" : played.has(i) ? "Played" : "";
  });
}
