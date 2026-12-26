/**
 * ShortStopper's marks on the page's root element. Its stylesheet reads them.
 * Some sites redraw that element while they load and drop marks they don't
 * know, so each mark is put back when it goes missing.
 */
const wanted = new Map();
let keeper = null;

function apply(root) {
  for (const [name, value] of wanted) {
    if (value === null) {
      if (root.hasAttribute(name)) root.removeAttribute(name);
    } else if (root.getAttribute(name) !== value) {
      root.setAttribute(name, value);
    }
  }
}

/**
 * @param {Record<string, string | null>} marks null removes a mark
 */
export function setRootMarks(marks) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(marks)) wanted.set(name, value);
  apply(root);
  keeper ??= new MutationObserver(() => apply(root));
  keeper.disconnect();
  keeper.observe(root, { attributes: true, attributeFilter: [...wanted.keys()] });
}

/**
 * @param {any} effective
 */
export function setRootFlags(effective) {
  setRootMarks({
    "data-ns-enabled": String(!!effective.enabled),
    "data-ns-hide-shelves": String(!!effective.hideShelves),
    "data-ns-hide-links": String(!!effective.hideLinks),
    "data-ns-hide-sidebar": String(!!effective.hideSidebarEntry),
    "data-ns-hide-channel-tab": String(!!effective.hideChannelShortsTab),
    "data-ns-hide-videos": String(!!effective.__hideVideos),
    "data-ns-site": effective.__siteId || ""
  });
}
