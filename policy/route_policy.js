/**
 * @typedef {"allow" | "block" | "unknown"} RouteAction
 * @typedef {{ action: RouteAction, reason: string, isFeed?: boolean, convertUrl?: string }} RoutePolicy
 */

function normalizePath(pathname) {
  const raw = String(pathname || "");
  return raw.startsWith("/") ? raw : `/${raw}`;
}

function splitPath(pathname) {
  return normalizePath(pathname).toLowerCase().split("/").filter(Boolean);
}

/** One slash at the start: "//name" would be read as another website. */
const onThisSite = (pathname) => normalizePath(pathname).replace(/^[/\\]+/, "/");

/** The channel or profile a tab of short videos belongs to: /@name/shorts gives /@name. */
function withoutTab(pathname) {
  return onThisSite(pathname).replace(/\/(shorts|reels|reels_tab|clips)(\/.*)?$/i, "");
}

function hasPrefix(pathname, prefix) {
  return normalizePath(pathname).toLowerCase().startsWith(prefix);
}

/**
 * Extract video ID from YouTube Shorts URL for conversion to watch URL
 * @param {string} pathname
 * @returns {string | null}
 */
function extractShortsVideoId(pathname) {
  const rawParts = normalizePath(pathname).split("/").filter(Boolean);
  if (rawParts[0]?.toLowerCase() === "shorts" && rawParts[1]) {
    // /shorts/VIDEO_ID or /shorts/VIDEO_ID?...
    const videoId = rawParts[1].split("?")[0].split("#")[0];
    // YouTube video IDs are 11 characters, alphanumeric with - and _
    if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return videoId;
    }
  }
  return null;
}

/**
 * @param {string} pathname
 * @returns {RoutePolicy}
 */
function classifyYouTube(pathname) {
  const parts = splitPath(pathname);

  // Shorts feed - no conversion possible
  if (parts[0] === "feed" && parts[1] === "shorts") {
    return { action: "block", reason: "shorts_feed", isFeed: true };
  }

  // Individual Short - redirect to watch page if video ID present
  if (parts[0] === "shorts") {
    const videoId = extractShortsVideoId(pathname);
    if (videoId) {
      return {
        action: "block",
        reason: "shorts",
        isFeed: false,
        convertUrl: `/watch?v=${videoId}`
      };
    }
    return { action: "block", reason: "shorts", isFeed: true };
  }

  // Channel Shorts tab
  if (parts[0]?.startsWith("@") && parts[1] === "shorts") {
    return { action: "block", reason: "channel_shorts_tab", isFeed: true, convertUrl: withoutTab(pathname) };
  }
  if ((parts[0] === "channel" || parts[0] === "c" || parts[0] === "user") && parts[2] === "shorts") {
    return { action: "block", reason: "channel_shorts_tab", isFeed: true, convertUrl: withoutTab(pathname) };
  }

  // Explicit allow list - these should never be blocked
  const allowPrefixes = [
    "/results",
    "/watch",
    "/playlist",
    "/channel/",
    "/c/",
    "/user/",
    "/@",
    "/post/",
    "/feed/subscriptions",
    "/feed/history",
    "/feed/library",
    "/feed/trending",
    "/gaming",
    "/music",
    "/premium"
  ];
  if (allowPrefixes.some((prefix) => hasPrefix(pathname, prefix))) {
    return { action: "allow", reason: "explicit_allow" };
  }

  // Home page - allow
  if (parts.length === 0 || pathname === "/") {
    return { action: "allow", reason: "home" };
  }

  return { action: "allow", reason: "non_shorts" };
}

const IG_RESERVED = new Set([
  "reel",
  "reels",
  "p",
  "explore",
  "accounts",
  "direct",
  "stories",
  "tv",
  "tags",
  "locations"
]);

/** First words of an address that are Instagram's own, not somebody's name. */
const IG_NOT_NAMES = new Set([...IG_RESERVED, "about", "api", "challenge", "developer", "emails", "graphql", "legal", "notifications", "press", "privacy", "search", "threads", "web", "your_activity"]);

/**
 * @param {string[]} parts
 */
function isInstagramProfilePath(parts) {
  if (!parts.length) return false;
  if (IG_RESERVED.has(parts[0])) return false;
  if (parts.length === 1) return true;
  return parts[1] !== "reels";
}

/**
 * @param {string} pathname
 * @returns {RoutePolicy}
 */
function classifyInstagram(pathname) {
  const parts = splitPath(pathname);

  if (!parts.length) return { action: "allow", reason: "landing" };

  if (parts[0] === "reels") {
    return { action: "block", reason: "reels_feed", isFeed: true };
  }
  if (parts[0] === "reel") {
    return { action: "block", reason: "reel", isFeed: true };
  }
  if (parts[0] === "explore" && parts[1] === "reels") {
    return { action: "block", reason: "explore_reels", isFeed: true };
  }
  if (!IG_RESERVED.has(parts[0]) && parts[1] === "reels") {
    return { action: "block", reason: "profile_reels_tab", isFeed: true, convertUrl: withoutTab(pathname) };
  }
  // Instagram puts the person's name first when it links to one of their reels.
  if (!IG_RESERVED.has(parts[0]) && parts[1] === "reel") {
    return { action: "block", reason: "reel", isFeed: true };
  }

  if (parts[0] === "p") return { action: "allow", reason: "post" };
  if (parts[0] === "explore") return { action: "allow", reason: "explore" };
  if (parts[0] === "search") return { action: "allow", reason: "search" };
  if (parts[0] === "accounts") return { action: "allow", reason: "accounts" };
  if (parts[0] === "direct") return { action: "allow", reason: "direct" };
  if (isInstagramProfilePath(parts)) return { action: "allow", reason: "profile" };

  return { action: "allow", reason: "non_reels" };
}

/**
 * @param {string} pathname
 * @returns {RoutePolicy}
 */
function classifyFacebook(pathname) {
  const parts = splitPath(pathname);

  if (!parts.length) return { action: "allow", reason: "landing" };

  if (parts[0] === "reels") {
    return { action: "block", reason: "reels_feed", isFeed: true };
  }
  if (parts[0] === "reel") {
    return { action: "block", reason: "reel", isFeed: true };
  }
  if (parts[0] === "watch" && parts[1] === "reels") {
    return { action: "block", reason: "watch_reels", isFeed: true };
  }

  // A page's own Reels tab
  if (parts[1] === "reels" || parts[1] === "reels_tab") {
    return { action: "block", reason: "profile_reels_tab", isFeed: true, convertUrl: withoutTab(pathname) };
  }

  // Explicit allows
  if (parts[0] === "watch" && parts[1] !== "reels") return { action: "allow", reason: "watch" };
  if (parts[0] === "marketplace") return { action: "allow", reason: "marketplace" };
  if (parts[0] === "groups") return { action: "allow", reason: "groups" };
  if (parts[0] === "events") return { action: "allow", reason: "events" };
  if (parts[0] === "gaming") return { action: "allow", reason: "gaming" };

  return { action: "allow", reason: "non_reels" };
}

const TIKTOK_FEEDS = new Set(["foryou", "fyp", "following", "friends", "explore", "discover", "trending", "tag", "music", "channel", "live", "topics", "place", "effect", "sticker", "t", "v"]);

/**
 * @param {string} pathname
 * @returns {RoutePolicy}
 */
function classifyTikTok(pathname) {
  const parts = splitPath(pathname);

  // The TikTok home page is the feed itself, so there is no safe page to send people to.
  if (!parts.length) return { action: "block", reason: "home_feed", isFeed: true };

  // TikTok's FYP (For You Page) - the main short-form feed
  if (parts[0] === "foryou" || parts[0] === "fyp") {
    return { action: "block", reason: "fyp", isFeed: true };
  }

  // Individual video pages - these are short-form by nature
  if (parts[0]?.startsWith("@") && (parts[1] === "video" || parts[1] === "photo")) {
    return { action: "block", reason: "video", isFeed: false };
  }

  // Explore, discover and trending are feeds. Search stays available.
  if (parts[0] === "explore" || parts[0] === "discover" || parts[0] === "trending") {
    return { action: "block", reason: "feed", isFeed: true };
  }
  if (parts[0] === "search") return { action: "allow", reason: "search" };

  // Allow settings, login, signup
  if (parts[0] === "setting" || parts[0] === "settings") return { action: "allow", reason: "settings" };
  if (parts[0] === "login" || parts[0] === "signup") return { action: "allow", reason: "auth" };

  // Profiles stay available. Opening a video from one is blocked.
  if (parts[0]?.startsWith("@") && !parts[1]) return { action: "allow", reason: "profile" };

  // A creator's live stream, and pages that hold no feed: messages, upload,
  // TikTok Studio, help and legal pages.
  if (parts[0]?.startsWith("@") && parts[1] === "live") return { action: "allow", reason: "live_stream" };
  if (!parts[0]?.startsWith("@") && !TIKTOK_FEEDS.has(parts[0])) return { action: "allow", reason: "not_a_feed" };

  return { action: "block", reason: "feed", isFeed: true };
}

/**
 * @param {string} pathname
 * @returns {RoutePolicy}
 */
function classifySnapchat(pathname) {
  const parts = splitPath(pathname);

  if (!parts.length) return { action: "allow", reason: "landing" };

  // Opening Spotlight changes the address to /@name/spotlight/ID.
  if (parts[0] === "spotlight" || (parts[0].startsWith("@") && parts[1] === "spotlight")) {
    return { action: "block", reason: "spotlight", isFeed: true };
  }

  // Allow other pages
  if (parts[0] === "add") return { action: "allow", reason: "add_friend" };
  if (parts[0] === "discover") return { action: "allow", reason: "discover" };

  return { action: "allow", reason: "non_spotlight" };
}

/**
 * @param {string} pathname
 * @returns {RoutePolicy}
 */
function classifyPinterest(pathname) {
  const parts = splitPath(pathname);

  if (!parts.length) return { action: "allow", reason: "landing" };

  // Watch is Pinterest's short-form video section
  if (parts[0] === "watch") {
    return { action: "block", reason: "watch", isFeed: true };
  }

  // Allow pins, boards, profiles, search
  if (parts[0] === "pin") return { action: "allow", reason: "pin" };
  if (parts[0] === "search") return { action: "allow", reason: "search" };
  if (parts[0] === "ideas") return { action: "allow", reason: "ideas" };

  return { action: "allow", reason: "non_watch" };
}

/** The one video a short-form address points at, or null for a feed. */
function singleIdFor(siteId, pathname) {
  const parts = splitPath(pathname);
  const named = parts[0]?.startsWith("@") || (siteId === "instagram" && parts[1] === "reel");
  const [kind, id] = named ? [parts[1], parts[2]] : parts;
  const kinds = { instagram: ["reel"], facebook: ["reel"], tiktok: ["video", "photo"], snapchat: ["spotlight"] };
  return id && kinds[siteId]?.includes(kind) ? id : null;
}

/** A post opened on its own. Videos are only hidden from feeds, not from here. */
function isPostPage(siteId, pathname) {
  const parts = splitPath(pathname);
  if (siteId === "reddit") return parts.includes("comments");
  if (siteId === "x") return parts[1] === "status" || parts[0] === "messages" || (parts[0] === "i" && parts[1] !== "lists" && parts[1] !== "communities");
  if (siteId === "linkedin") return parts[0] === "posts" || (parts[0] === "feed" && parts[1] === "update") || ["messaging", "learning", "video", "events"].includes(parts[0]);
  if (siteId === "tumblr") return /^\d{6,}$/.test(parts[1] || "") || ["messages", "settings", "new"].includes(parts[0]);
  if (siteId === "twitch") return parts[1] === "clip";
  if (siteId === "threads") return parts[1] === "post" || parts[0] === "t";
  return false;
}

/**
 * @param {string} siteId
 * @param {string} url
 * @returns {RoutePolicy}
 */
export function classifyRoute(siteId, url) {
  const policy = classify(siteId, url);
  if (policy.action !== "block") return policy;
  const singleId = singleIdFor(siteId, new URL(url).pathname);
  return singleId ? { ...policy, singleId, isFeed: false } : policy;
}

/**
 * Whose page or video an address is, as "tiktok:name", when the address says so.
 * @param {string} siteId
 * @param {string} url
 */
export function creatorFromUrl(siteId, url) {
  let parts;
  try {
    parts = splitPath(new URL(url).pathname);
  } catch {
    return null;
  }
  const [name = "", kind] = parts;
  if (siteId === "tiktok") return /^@[a-z0-9._]{1,30}$/.test(name) ? `tiktok:${name.slice(1)}` : null;
  if (siteId !== "instagram" || IG_NOT_NAMES.has(name) || !/^[a-z0-9._]{1,30}$/.test(name)) return null;
  return !kind || ["reel", "reels", "p", "tagged"].includes(kind) ? `instagram:${name}` : null;
}

/** Pages on the optional sites that hold nothing but short videos. */
function classifyVideoTab(siteId, pathname, search) {
  const parts = splitPath(pathname);
  const isClips = siteId === "twitch" && (parts.length === 2 || (parts[0] === "directory" && parts.length === 4)) && parts.at(-1) === "clips";
  if (siteId === "twitch" && parts[1] === "videos" && /[?&]filter=clips\b/.test(search)) return { action: "block", reason: "clips", convertUrl: onThisSite(pathname) };
  if (isClips) return { action: "block", reason: "clips", convertUrl: withoutTab(pathname) };
  if (siteId === "tumblr" && parts[0] === "explore" && parts[1] === "video") {
    return { action: "block", reason: "video_tab", convertUrl: "/explore/trending" };
  }
  return null;
}

function classify(siteId, url) {
  let pathname = "/";
  let search = "";
  try {
    ({ pathname, search } = new URL(url));
  } catch {
    pathname = "/";
  }

  switch (siteId) {
    case "youtube":
      return classifyYouTube(pathname);
    case "instagram":
      return classifyInstagram(pathname);
    case "facebook":
      return classifyFacebook(pathname);
    case "tiktok":
      return classifyTikTok(pathname);
    case "snapchat":
      return classifySnapchat(pathname);
    case "pinterest":
      return classifyPinterest(pathname);
    case "reddit":
    case "x":
    case "linkedin":
    case "threads":
    case "tumblr":
    case "twitch":
      return classifyVideoTab(siteId, pathname, search) || (isPostPage(siteId, pathname)
        ? { action: "allow", reason: "post" }
        : { action: "allow", reason: "mixed_feed", hidesVideos: true });
    default:
      return { action: "unknown", reason: "no_policy" };
  }
}
