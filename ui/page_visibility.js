import { setRootMarks } from "./root_flags.js";

function pauseMedia(event) {
  if (event.target instanceof HTMLMediaElement) event.target.pause();
}

/** Hide the page, and keep anything on it from playing out of sight. */
export function hardHidePage() {
  try {
    setRootMarks({ "data-ns-preblock": "true" });
    document.addEventListener("play", pauseMedia, true);
    for (const media of document.querySelectorAll("video, audio")) media.pause();
  } catch {}
}

export function unhidePage() {
  try {
    setRootMarks({ "data-ns-preblock": null });
    document.removeEventListener("play", pauseMedia, true);
  } catch {}
}
