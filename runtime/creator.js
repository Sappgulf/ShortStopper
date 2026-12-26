import { creatorFromUrl } from "../policy/route_policy.js";

/**
 * Instagram often opens a reel at /reel/ID, without saying whose it is. The
 * name comes from the link that was clicked, or from the page's own address
 * for this very reel. Without either, the reel counts as anybody's.
 */
const KEY = "ns_creator";
const reelId = (url) => {
  try {
    return new URL(url).pathname.match(/\/(?:reel|reels|p)\/([\w-]+)/)?.[1] || "";
  } catch {
    return "";
  }
};

/** Keep whose reel a clicked link leads to, in this tab, until the next one. */
export function rememberCreator(siteId, url) {
  const key = siteId === "instagram" && creatorFromUrl(siteId, url);
  const id = key && reelId(url);
  if (!id) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ id, key }));
  } catch {}
}

/** @returns {string | null} "instagram:name", "tiktok:name", or null when nobody says */
export function findCreator(siteId, url, root = document) {
  const key = creatorFromUrl(siteId, url);
  if (key || siteId !== "instagram") return key;
  const id = reelId(url);
  if (!id) return null;
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (kept?.id === id && typeof kept.key === "string") return kept.key;
  } catch {}
  // The page's description of itself stays behind when Instagram moves on, so the ID must match.
  const own = root.querySelector('meta[property="og:url"]')?.getAttribute("content") || "";
  return reelId(own) === id ? creatorFromUrl(siteId, own) : null;
}
