/**
 * @param {string | null | undefined} k
 */
export function normalizeKey(k) {
  return String(k || "").trim().toLowerCase();
}

/**
 * @param {string} url
 * @returns {string | null}
 */
export function channelKeyFromUrl(url) {
  try {
    const u = new URL(url);
    const p = u.pathname.split("/").filter(Boolean);

    if (p[0]?.startsWith("@")) return p[0].toLowerCase();
    if (p[0] === "channel" && p[1]) return p[1];
    if (p[0] === "c" && p[1]) return `c/${p[1].toLowerCase()}`;
    if (p[0] === "user" && p[1]) return `user/${p[1].toLowerCase()}`;
  } catch {}
  return null;
}

/**
 * @param {string} pathname
 */
export function shouldAttemptDomChannelKey(pathname) {
  const p = String(pathname || "");
  return p === "/watch" || p.startsWith("/shorts");
}

const HANDLE = /@[\w.\-\u00b7]{3,30}/;

/**
 * The channel a video belongs to. Only the video's own owner line counts: the
 * sidebar links to channels too, and a watched video can stay behind a Short.
 * @param {ParentNode} root
 * @param {string} [pathname]
 * @returns {string | null}
 */
export function channelKeyFromDom(root, pathname = "/watch") {
  if (!root?.querySelector) return null;
  const owners = pathname.startsWith("/shorts")
    ? ["ytd-reel-video-renderer[is-active]", "yt-reel-channel-bar-view-model", "ytd-reel-player-header-renderer", "ytm-reel-player-overlay-renderer"]
    : ["ytd-watch-metadata ytd-video-owner-renderer", "ytd-video-owner-renderer", "ytd-watch-metadata ytd-channel-name", "ytm-slim-owner-renderer"];
  for (const owner of owners) {
    for (const prefix of ["/@", "/channel/"]) {
      const href = root.querySelector(`${owner} a[href^="${prefix}"]`)?.getAttribute("href");
      const key = href && channelKeyFromUrl(`https://www.youtube.com${href}`);
      if (key) return key;
    }
  }
  return null;
}

/**
 * A channel page has two addresses: its handle and its ID. Find the other one,
 * so a channel saved under either is recognized under both.
 * @param {string} key the one in the address
 * @param {ParentNode} root
 * @returns {string | null}
 */
export function otherChannelKey(key, root) {
  if (!key || !root?.querySelectorAll) return null;
  for (const script of root.querySelectorAll("script")) {
    const text = script.textContent || "";
    const at = text.indexOf('"channelMetadataRenderer"');
    if (at < 0) continue;
    const id = text.slice(at).match(/"externalId":"(UC[\w-]{22})"/)?.[1];
    const handle = text.slice(at).match(/"vanityChannelUrl":"[^"]*\/(@[^"/]+)"/)?.[1]?.toLowerCase();
    // The script is from the first page loaded. It may be about another channel by now.
    if (id && handle && normalizeKey(id) === normalizeKey(key)) return handle;
    if (id && handle && handle === normalizeKey(key)) return id;
  }
  if (key.startsWith("@")) return null;
  const header = root.querySelector("yt-page-header-view-model, #channel-handle, ytd-c4-tabbed-header-renderer");
  return header?.textContent?.match(HANDLE)?.[0].toLowerCase() || null;
}
