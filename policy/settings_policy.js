import { SITES, VALID_CHANNEL_MODES } from "../storage/settings.js";
import { normalizeKey } from "../runtime/channel.js";

const SITE_SETTING_KEYS = Object.fromEntries(SITES.map((site) => [site.id, site.key]));
/** A channel can be known by its handle and its ID at the same time. */
const asKeys = (channel) => [].concat(channel || []).map(normalizeKey).filter(Boolean);

/**
 * @param {import("../storage/settings.js").Settings} settings
 * @param {string | string[] | null} channel
 */
export function isWhitelisted(settings, channel) {
  const list = Array.isArray(settings.channelWhitelist) ? settings.channelWhitelist : [];
  const keys = asKeys(channel);
  return list.some((x) => keys.includes(normalizeKey(x)));
}

/**
 * @param {import("../storage/settings.js").Settings} settings
 * @param {string | string[] | null} channel
 */
export function computeMode(settings, channel) {
  const keys = asKeys(channel);
  const found = Object.entries(settings.channelOverrides || {}).find(([key]) => keys.includes(normalizeKey(key)));
  if (found && VALID_CHANNEL_MODES.has(found[1])) return found[1];
  return isWhitelisted(settings, channel) ? "off" : "both";
}

/**
 * @param {import("../storage/settings.js").Settings} settings
 * @param {string | string[] | null} channel
 */
export function resolveEffectiveSettings(settings, channel) {
  const mode = computeMode(settings, channel);
  const enabled = !!settings.enabled && mode !== "off";

  const hideEnabled = enabled && (mode === "hide" || mode === "both");
  const redirectEnabled = enabled && (mode === "redirect" || mode === "both");

  return {
    ...settings,
    enabled,
    hideShelves: hideEnabled && !!settings.hideShelves,
    hideLinks: hideEnabled && !!settings.hideLinks,
    hideSidebarEntry: hideEnabled && !!settings.hideSidebarEntry,
    hideChannelShortsTab: hideEnabled && !!settings.hideChannelShortsTab,
    __channelKey: [].concat(channel || [])[0] || null,
    __mode: mode,
    __redirectEnabled: redirectEnabled
  };
}

/**
 * @param {import("../storage/settings.js").Settings} settings
 * @param {string} siteId
 */
export function isSiteEnabled(settings, siteId) {
  if (!settings?.enabled) return false;
  const key = SITE_SETTING_KEYS[siteId];
  if (!key) return false;
  return settings[key] !== false;
}
