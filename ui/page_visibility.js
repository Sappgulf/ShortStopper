function pauseMedia(event) {
  if (event.target instanceof HTMLMediaElement) event.target.pause();
}

/** Hide the page, and keep anything on it from playing out of sight. */
export function hardHidePage() {
  try {
    document.documentElement.setAttribute("data-ns-preblock", "true");
    document.addEventListener("play", pauseMedia, true);
    for (const media of document.querySelectorAll("video, audio")) media.pause();
  } catch {}
}

export function unhidePage() {
  try {
    document.documentElement.removeAttribute("data-ns-preblock");
    document.removeEventListener("play", pauseMedia, true);
  } catch {}
}
