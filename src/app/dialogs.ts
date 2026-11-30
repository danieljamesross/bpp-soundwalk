import { $, onSwipe } from "./dom";
import { DIRECTIONS, FINISHED } from "./stages";

/** Directions to stage `n`, or the farewell after the last. */
export function showDirections(n: number) {
  $("#directions-title").textContent =
    n === FINISHED ? "Well done!" : `Directions to stage ${n}`;
  $("#directions-body").replaceChildren(
    ...DIRECTIONS[n].map((text) =>
      Object.assign(document.createElement("p"), { textContent: text }),
    ),
  );
  const dialog = $<HTMLDialogElement>("#directions");
  if (!dialog.open) dialog.showModal();
}

/** Opens the instructions or credits, at the top. */
export function openSheet(selector: "#help" | "#credits") {
  const dialog = $<HTMLDialogElement>(selector);
  dialog.showModal();
  dialog.scrollTop = 0;
}

export function initSheets() {
  for (const selector of ["#help", "#credits"]) {
    const dialog = $<HTMLDialogElement>(selector);
    onSwipe(dialog, () => dialog.close());
  }
}
