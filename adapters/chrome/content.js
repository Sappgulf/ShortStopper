import { start } from "./content_module.js";
import { unhidePage } from "../../ui/page_visibility.js";
import { clearBlockOverlay } from "../../ui/overlay.js";

// Runs in the browser's isolated content-script world. Fail open so an
// unavailable browser API cannot leave ordinary websites hidden.
// A tab can be handed this file twice, when access to its site is given again.
if (!globalThis.shortStopperRuns) {
  globalThis.shortStopperRuns = true;
  start().catch(() => {
    clearBlockOverlay();
    unhidePage();
  });
}
