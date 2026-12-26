import { setRootMarks } from "../ui/root_flags.js";

/**
 * YouTube's own ways of keeping someone there: the home feed, the suggestions
 * over the end of a video, and autoplay. Each has its own switch.
 */
const TRIES = 20;
let timer = 0;

/** YouTube's own autoplay switch, on a computer and on a phone. Only pressed when it is on. */
function autoplayIsOff() {
  const button = document.querySelector('.ytp-autonav-toggle-button, .ytm-autonav-toggle-button-container [aria-pressed], button.ytm-autonav-toggle-button-container');
  if (!button) return false;
  if (button.getAttribute("aria-checked") === "true" || button.getAttribute("aria-pressed") === "true") /** @type {HTMLElement} */ (button).click();
  return true;
}

/** @param {{ home: boolean, end: boolean, autoplay: boolean }} wanted */
export function setYouTubeExtras({ home, end, autoplay }) {
  setRootMarks({ "data-ns-yt-home": home ? "true" : null, "data-ns-yt-end": end ? "true" : null });
  clearInterval(timer);
  if (!autoplay || location.pathname !== "/watch") return;
  // The player is filled in after the page.
  let tries = 0;
  timer = setInterval(() => {
    if (autoplayIsOff() || ++tries >= TRIES) clearInterval(timer);
  }, 1000);
}
