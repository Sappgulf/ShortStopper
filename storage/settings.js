/**
 * @typedef {{ on: boolean, days: number[], from: string, to: string }} Schedule
 * @typedef {Object} Settings
 * @property {boolean} enabled
 * @property {boolean} redirectShorts
 * @property {boolean} hideShelves
 * @property {boolean} hideLinks
 * @property {boolean} hideSidebarEntry
 * @property {boolean} hideChannelShortsTab
 * @property {boolean} hideAds
 * @property {"off" | "limit" | "any"} singleVideos one video opened on its own, not the feed
 * @property {number} singleLimit how many of those a day when singleVideos is "limit"
 * @property {Schedule} schedule
 * @property {Record<string, Schedule>} siteSchedules a site with its own hours. With `on` false it is always blocked.
 * @property {number} dailyMinutes minutes a day the feeds may be open, 0 for none
 * @property {number} windDown how many of those minutes go each week, 0 for none
 * @property {string} windDownFrom the day that began, YYYY-MM-DD
 * @property {Schedule} strict hours without breaks: no pause, no minutes, nothing to allow
 * @property {boolean} askReason ask why before a feed is opened
 * @property {string} blockMessage the person's own words on the block screen
 * @property {string} blockLink and somewhere to go instead
 * @property {Array<{ text: string, link: string }>} swaps things to do instead, one of which the block screen suggests
 * @property {"off" | "breathe" | "wait" | "phrase"} lock a hurdle before blocking can be weakened
 * @property {boolean} hideYtHome YouTube's home feed, off unless chosen
 * @property {boolean} hideYtEnd the suggestions over the end of a video
 * @property {boolean} stopYtAutoplay
 * @property {boolean} quickFixes look once a day for repairs to the blocking. The only thing that goes online.
 * @property {number} minutesPerStop used only for the time estimate on the Stats page
 * @property {string[]} channelWhitelist
 * @property {Record<string, "hide" | "redirect" | "both" | "off">} channelOverrides
 * @property {string[]} creators "instagram:name" or "tiktok:name", whose videos stay open
 */

/**
 * @typedef {Object} LocalState
 * @property {string} blockedDate
 * @property {number} blockedTotal
 * @property {{ days: Record<string, { total: number, channels: Record<string, number>, ads?: Record<string, number>, hours?: Record<string, number>, allowed?: number, reasons?: Record<string, number> }>, oldCountUntil?: string, since?: string, lastAllowed?: string, best?: number }} stats
 */

/**
 * Every site, in the order the pages list them. "feed" sites have short-video
 * pages to block. "posts" sites mix videos into an ordinary feed, where they
 * can be hidden. Those start off, and Chrome asks for access to their `origin`
 * only when one is switched on.
 */
export const SITES = [
  { id: "youtube", key: "blockYouTubeShorts", kind: "feed", name: "YouTube", label: "YouTube Shorts" },
  { id: "instagram", key: "blockInstagramReels", kind: "feed", name: "Instagram", label: "Instagram Reels" },
  { id: "tiktok", key: "blockTikTok", kind: "feed", name: "TikTok", label: "TikTok" },
  { id: "facebook", key: "blockFacebookReels", kind: "feed", name: "Facebook", label: "Facebook Reels" },
  { id: "snapchat", key: "blockSnapchatSpotlight", kind: "feed", name: "Snapchat", label: "Snapchat Spotlight" },
  { id: "pinterest", key: "blockPinterestWatch", kind: "feed", name: "Pinterest", label: "Pinterest Watch" },
  { id: "reddit", key: "blockRedditVideos", kind: "posts", name: "Reddit", label: "Reddit", origin: "https://www.reddit.com/*" },
  { id: "x", key: "blockXVideos", kind: "posts", name: "X", label: "X", origin: "https://x.com/*" },
  { id: "linkedin", key: "blockLinkedInVideos", kind: "posts", name: "LinkedIn", label: "LinkedIn", origin: "https://www.linkedin.com/*" },
  { id: "threads", key: "blockThreadsVideos", kind: "posts", name: "Threads", label: "Threads", origin: "https://www.threads.com/*" },
  { id: "tumblr", key: "blockTumblrVideos", kind: "posts", name: "Tumblr", label: "Tumblr", origin: "https://www.tumblr.com/*" },
  { id: "twitch", key: "blockTwitchClips", kind: "posts", name: "Twitch clips", label: "Twitch", origin: "https://www.twitch.tv/*" }
];

export const MAX_DAYS = 90;
export const MAX_CHANNELS = 500;
export const MAX_MESSAGE = 120;
export const MAX_SWAPS = 8;
export const MAX_SWAP = 60;
export const LOCKS = ["off", "breathe", "wait", "phrase"];
/** What someone can answer when asked why they open a feed. */
export const REASONS = ["bored", "habit", "friend", "work"];
const MAX_KEY_LENGTH = 60;

/** @type {Settings} */
export const DEFAULT_SETTINGS = {
  enabled: true,
  ...Object.fromEntries(SITES.map((site) => [site.key, site.kind === "feed"])),

  redirectShorts: true,
  hideShelves: true,
  hideLinks: true,
  hideSidebarEntry: true,
  hideChannelShortsTab: true,

  hideAds: false,

  singleVideos: "off",
  singleLimit: 5,
  schedule: { on: false, days: [1, 2, 3, 4, 5], from: "09:00", to: "17:00" },
  siteSchedules: {},
  dailyMinutes: 0,
  windDown: 0,
  windDownFrom: "",
  strict: { on: false, days: [1, 2, 3, 4, 5], from: "21:00", to: "23:59" },
  askReason: false,
  blockMessage: "",
  blockLink: "",
  swaps: [],
  hideYtHome: false,
  hideYtEnd: false,
  stopYtAutoplay: false,
  quickFixes: false,
  lock: "off",
  minutesPerStop: 5,

  channelWhitelist: [],
  channelOverrides: {},
  creators: []
};

export const TOGGLE_KEYS = Object.keys(DEFAULT_SETTINGS).filter((key) => typeof DEFAULT_SETTINGS[key] === "boolean");

/** @type {LocalState} */
export const DEFAULT_LOCAL_STATE = {
  blockedDate: "", // YYYY-MM-DD
  blockedTotal: 0, // today's total
  stats: { days: {} } // { days: { "YYYY-MM-DD": { total, channels: { key: n }, ads: { key: n }, allowed: n } } }
};

// Written by older versions. Removed on install and update. Since 2.0.0 the
// allowlist always applies, so its separate switch is gone too.
export const RETIRED_SYNC_KEYS = ["strictRedirect", "adBlockEnabled", "adblockInsights", "whitelistMode"];
export const RETIRED_LOCAL_KEYS = ["adblockHistory"];

/** The starting points on the welcome page. Sites and ads are chosen apart from them. */
export const PRESETS = {
  gentle: { singleVideos: "any", dailyMinutes: 20, windDown: 0, windDownFrom: "", lock: "breathe", askReason: false },
  balanced: { singleVideos: "limit", singleLimit: 3, dailyMinutes: 0, windDown: 0, windDownFrom: "", lock: "breathe", askReason: false },
  strict: { singleVideos: "off", dailyMinutes: 0, windDown: 0, windDownFrom: "", lock: "wait", askReason: true }
};

export const VALID_CHANNEL_MODES = new Set(["hide", "redirect", "both", "off"]);

/**
 * @template T
 * @param {T} defaults
 * @param {Partial<T>} value
 * @returns {T}
 */
export function mergeDefaults(defaults, value) {
  return { ...defaults, ...(value || {}) };
}

const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const whole = (value, min, max, fallback) =>
  Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback;
const clock = (value, fallback) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fallback);
const isKey = (value) => typeof value === "string" && value.length > 0 && value.length <= MAX_KEY_LENGTH;

function sanitizeSchedule(raw, base = DEFAULT_SETTINGS.schedule) {
  const value = raw && typeof raw === "object" ? raw : base;
  const days = Array.isArray(value.days) ? value.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : base.days;
  return {
    on: value.on === true,
    days: [...new Set(days)].sort(),
    from: clock(value.from, base.from),
    to: clock(value.to, base.to)
  };
}

function sanitizeSiteSchedules(raw) {
  if (!raw || typeof raw !== "object") return {};
  return Object.fromEntries(SITES.filter((site) => raw[site.id] && typeof raw[site.id] === "object")
    .map((site) => [site.id, sanitizeSchedule(raw[site.id])]));
}

/** A web address, or nothing. Never a script or a file. */
export function cleanLink(value) {
  try {
    const url = new URL(String(value).trim());
    return /^https?:$/.test(url.protocol) && url.href.length <= 300 ? url.href : "";
  } catch {
    return "";
  }
}

const words = (value, length) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, length) : "");

function sanitizeSwaps(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((swap) => ({ text: words(swap?.text, MAX_SWAP), link: cleanLink(swap?.link) })).filter((swap) => swap.text).slice(0, MAX_SWAPS);
}

export const CREATOR = /^(instagram|tiktok):[a-z0-9._]{1,30}$/;

/**
 * @param {Partial<Settings> | null | undefined} raw
 * @returns {Settings}
 */
export function sanitizeSettings(raw) {
  const merged = mergeDefaults(DEFAULT_SETTINGS, raw);
  const overrides = {};
  if (merged.channelOverrides && typeof merged.channelOverrides === "object") {
    for (const [key, value] of Object.entries(merged.channelOverrides).slice(0, MAX_CHANNELS)) {
      if (isKey(key) && VALID_CHANNEL_MODES.has(value)) overrides[key] = value;
    }
  }
  return {
    ...Object.fromEntries(TOGGLE_KEYS.map((key) => [key, !!merged[key]])),
    singleVideos: oneOf(merged.singleVideos, ["off", "limit", "any"], "off"),
    singleLimit: whole(merged.singleLimit, 1, 20, DEFAULT_SETTINGS.singleLimit),
    schedule: sanitizeSchedule(merged.schedule),
    siteSchedules: sanitizeSiteSchedules(merged.siteSchedules),
    dailyMinutes: whole(merged.dailyMinutes, 0, 120, 0),
    windDown: whole(merged.windDown, 0, 60, 0),
    windDownFrom: /^\d{4}-\d\d-\d\d$/.test(merged.windDownFrom) && !Number.isNaN(Date.parse(merged.windDownFrom)) ? merged.windDownFrom : "",
    strict: sanitizeSchedule(merged.strict, DEFAULT_SETTINGS.strict),
    blockMessage: words(merged.blockMessage, MAX_MESSAGE),
    blockLink: cleanLink(merged.blockLink),
    swaps: sanitizeSwaps(merged.swaps),
    quickFixes: merged.quickFixes === true, // going online takes a clear yes
    lock: oneOf(merged.lock, LOCKS, "off"),
    minutesPerStop: whole(merged.minutesPerStop, 1, 60, DEFAULT_SETTINGS.minutesPerStop),
    channelWhitelist: Array.isArray(merged.channelWhitelist)
      ? [...new Set(merged.channelWhitelist.filter(isKey))].slice(0, MAX_CHANNELS)
      : [],
    channelOverrides: overrides,
    creators: Array.isArray(merged.creators)
      ? [...new Set(merged.creators.filter((key) => CREATOR.test(key)))].slice(0, MAX_CHANNELS)
      : []
  };
}

// Chrome Sync takes at most 8,192 bytes per item, which a long channel list
// passes. Lists are therefore spread over several items: name, name_1, name_2…
const PARTS = 6;
const PART_BYTES = 7000;
const LISTS = ["channelWhitelist", "channelOverrides", "creators"];
const partName = (name, n) => (n ? `${name}_${n}` : name);
const bytes = (value) => new TextEncoder().encode(JSON.stringify(value)).length;

/** Every sync key the settings can be stored under. */
export const SYNC_KEYS = [
  ...Object.keys(DEFAULT_SETTINGS),
  ...LISTS.flatMap((name) => Array.from({ length: PARTS - 1 }, (_, i) => partName(name, i + 1)))
];

/**
 * @param {Partial<Settings>} patch
 * @returns {{ set: Record<string, unknown>, remove: string[] }}
 */
export function packSettings(patch) {
  const set = { ...patch };
  const remove = [];
  for (const name of LISTS) {
    if (!(name in patch)) continue;
    const isArray = Array.isArray(patch[name]);
    const parts = [[]];
    let size = 2;
    for (const entry of isArray ? patch[name] : Object.entries(patch[name])) {
      const cost = bytes(entry) + 1;
      if (size + cost > PART_BYTES) {
        parts.push([]);
        size = 2;
      }
      parts.at(-1).push(entry);
      size += cost;
    }
    if (parts.length > PARTS) throw new Error("Too many channels");
    for (let n = 0; n < PARTS; n++) {
      if (n < parts.length) set[partName(name, n)] = isArray ? parts[n] : Object.fromEntries(parts[n]);
      else remove.push(partName(name, n));
    }
  }
  return { set, remove };
}

/**
 * @param {Record<string, any>} stored
 * @returns {Settings}
 */
export function unpackSettings(stored) {
  const whole = { ...stored };
  for (const name of LISTS) {
    const parts = Array.from({ length: PARTS }, (_, n) => stored?.[partName(name, n)]).filter(Boolean);
    whole[name] = name !== "channelOverrides"
      ? parts.filter(Array.isArray).flat()
      : Object.assign({}, ...parts.filter((part) => typeof part === "object"));
  }
  return sanitizeSettings(whole);
}
