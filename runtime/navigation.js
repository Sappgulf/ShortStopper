/**
 * Report every address change on the page, also the ones a site makes without
 * loading a new page. Chrome's Navigation API announces those, so nothing has
 * to run while the page is idle. Browsers without it get a slow check instead.
 * @param {() => void} onNav
 */
export function hookSpaNavigation(onNav) {
  window.addEventListener("popstate", onNav);
  window.addEventListener("hashchange", onNav, true);

  // YouTube finishes loading a page's data after its address has changed.
  window.addEventListener("yt-navigate-finish", onNav, true);
  window.addEventListener("yt-page-data-updated", onNav, true);

  // @ts-ignore Not in every TypeScript DOM library yet
  const navigation = window.navigation;
  if (navigation?.addEventListener) {
    navigation.addEventListener("currententrychange", onNav);
    return;
  }
  let last = location.href;
  setInterval(() => {
    if (document.hidden || location.href === last) return;
    last = location.href;
    onNav();
  }, 400);
}

/**
 * @param {() => void} fn
 * @param {number} delayMs
 */
export function createDebounced(fn, delayMs) {
  let timer = null;
  return () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn();
    }, delayMs);
  };
}
