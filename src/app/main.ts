import { initSheets } from "./dialogs";
import { $, onSwipe, WIDE } from "./dom";
import { startGps } from "./gps";
import { loadMap } from "./map";
import { initOffline } from "./offline";
import { initPlayer, renderPlayer, unlockAudio } from "./player";
import { buildStageList } from "./stage-list";
import { subscribe } from "./state";
import { initToast } from "./toast";

/** From the intro to the map, starting GPS. */
function begin() {
  unlockAudio();
  $("#intro").hidden = true;
  $("#walk").hidden = false;
  document.body.classList.add("walking");
  $<HTMLMetaElement>('meta[name="theme-color"]').content = "#98B3AD";
  $("#walk-title").focus();
  startGps();
}

buildStageList();
initPlayer();
subscribe(renderPlayer);
initToast();
initSheets();
void loadMap();
void initOffline();

// There's room for the stage list beside the map, so open it there.
const stagesPanel = $<HTMLDetailsElement>("#stages-panel");
const syncStagesPanel = () => {
  stagesPanel.open = WIDE.matches;
};
syncStagesPanel();
WIDE.addEventListener("change", syncStagesPanel);

$("#begin").addEventListener("click", begin);
onSwipe($("#intro"), () => {
  if (!$("#intro").hidden) begin();
});
