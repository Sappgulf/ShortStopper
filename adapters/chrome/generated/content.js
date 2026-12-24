// Generated from adapters/chrome/content.js by npm run build. Do not edit.
(() => {
  // storage/settings.js
  var DEFAULT_SETTINGS = {
    enabled: true,
    blockYouTubeShorts: true,
    blockInstagramReels: true,
    blockFacebookReels: true,
    blockTikTok: true,
    blockSnapchatSpotlight: true,
    blockPinterestWatch: true,
    redirectShorts: true,
    hideShelves: true,
    hideLinks: true,
    hideSidebarEntry: true,
    hideChannelShortsTab: true,
    hideAds: true,
    whitelistMode: false,
    channelWhitelist: [],
    channelOverrides: {}
  };
  var VALID_CHANNEL_MODES = /* @__PURE__ */ new Set(["hide", "redirect", "both", "off"]);
  function mergeDefaults(defaults, value) {
    return { ...defaults, ...value || {} };
  }
  function sanitizeSettings(raw) {
    const merged = mergeDefaults(DEFAULT_SETTINGS, raw);
    const whitelist = Array.isArray(merged.channelWhitelist) ? merged.channelWhitelist.filter((x) => typeof x === "string").slice(0, 500) : [];
    const overrides = {};
    if (merged.channelOverrides && typeof merged.channelOverrides === "object") {
      for (const [key, value] of Object.entries(merged.channelOverrides)) {
        if (typeof key !== "string") continue;
        if (!VALID_CHANNEL_MODES.has(value)) continue;
        overrides[key] = value;
      }
    }
    return {
      enabled: !!merged.enabled,
      blockYouTubeShorts: !!merged.blockYouTubeShorts,
      blockInstagramReels: !!merged.blockInstagramReels,
      blockFacebookReels: !!merged.blockFacebookReels,
      blockTikTok: !!merged.blockTikTok,
      blockSnapchatSpotlight: !!merged.blockSnapchatSpotlight,
      blockPinterestWatch: !!merged.blockPinterestWatch,
      redirectShorts: !!merged.redirectShorts,
      hideShelves: !!merged.hideShelves,
      hideLinks: !!merged.hideLinks,
      hideSidebarEntry: !!merged.hideSidebarEntry,
      hideChannelShortsTab: !!merged.hideChannelShortsTab,
      hideAds: !!merged.hideAds,
      whitelistMode: !!merged.whitelistMode,
      channelWhitelist: whitelist,
      channelOverrides: overrides
    };
  }

  // runtime/channel.js
  function normalizeKey(k) {
    return String(k || "").trim().toLowerCase();
  }
  function channelKeyFromUrl(url) {
    try {
      const u = new URL(url);
      const p = u.pathname.split("/").filter(Boolean);
      if (p[0]?.startsWith("@")) return p[0].toLowerCase();
      if (p[0] === "channel" && p[1]) return p[1];
      if (p[0] === "c" && p[1]) return `c/${p[1].toLowerCase()}`;
      if (p[0] === "user" && p[1]) return `user/${p[1].toLowerCase()}`;
    } catch {
    }
    return null;
  }
  function shouldAttemptDomChannelKey(pathname) {
    const p = String(pathname || "");
    return p === "/watch" || p.startsWith("/shorts");
  }
  function channelKeyFromDom(root) {
    if (!root?.querySelector) return null;
    const selectors = [
      'ytd-channel-name a[href^="/@"]',
      'ytd-channel-name a[href^="/channel/"]',
      'ytd-video-owner-renderer a[href^="/@"]',
      'ytd-video-owner-renderer a[href^="/channel/"]',
      'a.yt-simple-endpoint[href^="/@"]',
      'a.yt-simple-endpoint[href^="/channel/"]'
    ];
    for (const sel of selectors) {
      const a = root.querySelector(sel);
      const href = a?.getAttribute?.("href");
      if (!href) continue;
      const key = channelKeyFromUrl(`https://www.youtube.com${href}`);
      if (key) return key;
    }
    const meta = root.querySelector('meta[itemprop="channelId"]');
    if (meta?.content) return meta.content;
    return null;
  }

  // runtime/navigation.js
  function hookSpaNavigation(onNav) {
    const _push = history.pushState;
    const _replace = history.replaceState;
    history.pushState = function(...args) {
      _push.apply(this, args);
      onNav();
    };
    history.replaceState = function(...args) {
      _replace.apply(this, args);
      onNav();
    };
    window.addEventListener("popstate", onNav);
    window.addEventListener("yt-navigate-start", onNav, true);
    window.addEventListener("yt-navigate-finish", onNav, true);
    window.addEventListener("yt-page-data-updated", onNav, true);
    window.addEventListener("yt-navigate", onNav, true);
    window.addEventListener("yt-action", (e) => {
      const detail = e.detail;
      if (detail?.actionName === "yt-navigate-action" || detail?.actionName === "yt-history-load") {
        onNav();
      }
    }, true);
    window.addEventListener("locationchange", onNav, true);
    window.addEventListener("hashchange", onNav, true);
  }
  function watchUrlChanges(onNav, intervalMs = 120) {
    let last = location.href;
    setInterval(() => {
      if (location.href === last) return;
      last = location.href;
      onNav();
    }, intervalMs);
  }
  function createDebounced(fn, delayMs) {
    let timer = null;
    return () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        fn();
      }, delayMs);
    };
  }

  // runtime/route_cache.js
  function createRouteCache({ ttlMs = 1500, maxEntries = 32 } = {}) {
    const cache = /* @__PURE__ */ new Map();
    function prune() {
      if (cache.size <= maxEntries) return;
      const keys = cache.keys();
      while (cache.size > maxEntries) {
        const next = keys.next();
        if (next.done) break;
        cache.delete(next.value);
      }
    }
    return {
      /**
       * @param {string} url
       */
      get(url) {
        const entry = cache.get(url);
        if (!entry) return null;
        if (Date.now() - entry.at > ttlMs) {
          cache.delete(url);
          return null;
        }
        return entry.value;
      },
      /**
       * @param {string} url
       * @param {unknown} value
       */
      set(url, value) {
        cache.set(url, { value, at: Date.now() });
        prune();
      },
      clear() {
        cache.clear();
      }
    };
  }

  // runtime/session_state.js
  var MAX_REDIRECTS_PER_MINUTE = 3;
  var REDIRECT_WINDOW_MS = 6e4;
  var REDIRECT_KEY = "ns_redirects";
  function readRedirects() {
    try {
      const list = JSON.parse(sessionStorage.getItem(REDIRECT_KEY) || "[]");
      return Array.isArray(list) ? list.filter((r) => typeof r?.to === "string" && typeof r.at === "number") : [];
    } catch {
      return [];
    }
  }
  function writeRedirects(list) {
    try {
      if (list.length) sessionStorage.setItem(REDIRECT_KEY, JSON.stringify(list.map(({ to, at }) => ({ to, at }))));
      else sessionStorage.removeItem(REDIRECT_KEY);
    } catch {
    }
  }
  function createBlockGate(repeatMs) {
    let lastUrl = "";
    let lastAt = 0;
    const redirectHistory = readRedirects();
    return {
      /**
       * @param {string} url
       */
      shouldCount(url) {
        const now = Date.now();
        if (url === lastUrl && now - lastAt < repeatMs) return false;
        lastUrl = url;
        lastAt = now;
        return true;
      },
      /**
       * Check if we should allow a redirect (loop protection)
       * @param {string} fromUrl
       * @param {string} toUrl
       * @returns {boolean}
       */
      canRedirect(fromUrl, toUrl) {
        const now = Date.now();
        while (redirectHistory.length > 0 && now - redirectHistory[0].at > REDIRECT_WINDOW_MS) {
          redirectHistory.shift();
        }
        const latest = redirectHistory[redirectHistory.length - 1];
        if (latest && latest.from === fromUrl && latest.to === toUrl && now - latest.at < 1e3) return true;
        const recentToSame = redirectHistory.filter((r) => r.to === toUrl).length;
        if (recentToSame >= MAX_REDIRECTS_PER_MINUTE) {
          return false;
        }
        const lastRedirect = redirectHistory[redirectHistory.length - 1];
        if (lastRedirect && lastRedirect.from === toUrl && lastRedirect.to === fromUrl) {
          return false;
        }
        redirectHistory.push({ from: fromUrl, to: toUrl, at: now });
        if (redirectHistory.length > 20) {
          redirectHistory.shift();
        }
        writeRedirects(redirectHistory);
        return true;
      },
      /**
       * Clear redirect history (e.g., when user manually navigates)
       */
      clearHistory() {
        redirectHistory.length = 0;
        writeRedirects(redirectHistory);
      }
    };
  }
  var BYPASS_KEY = "ns_bypass";
  var BYPASS_DURATION_MS = 10 * 60 * 1e3;
  function createBypassManager() {
    return {
      /**
       * Check if bypass is active for a site
       * @param {string} siteId
       * @returns {boolean}
       */
      isActive(siteId2) {
        try {
          const raw = sessionStorage.getItem(BYPASS_KEY);
          if (!raw) return false;
          const data = JSON.parse(raw);
          if (!data || typeof data !== "object") return false;
          const entry = data[siteId2];
          if (!entry || typeof entry.until !== "number") return false;
          return Date.now() < entry.until;
        } catch {
          return false;
        }
      },
      /**
       * Enable bypass for a site
       * @param {string} siteId
       * @param {number} [durationMs]
       */
      enable(siteId2, durationMs = BYPASS_DURATION_MS) {
        try {
          const raw = sessionStorage.getItem(BYPASS_KEY);
          const data = raw ? JSON.parse(raw) : {};
          data[siteId2] = { until: Date.now() + durationMs };
          sessionStorage.setItem(BYPASS_KEY, JSON.stringify(data));
        } catch {
        }
      },
      /**
       * Disable bypass for a site
       * @param {string} siteId
       */
      disable(siteId2) {
        try {
          const raw = sessionStorage.getItem(BYPASS_KEY);
          if (!raw) return;
          const data = JSON.parse(raw);
          delete data[siteId2];
          sessionStorage.setItem(BYPASS_KEY, JSON.stringify(data));
        } catch {
        }
      },
      /**
       * Get remaining bypass time in ms
       * @param {string} siteId
       * @returns {number}
       */
      getRemainingMs(siteId2) {
        try {
          const raw = sessionStorage.getItem(BYPASS_KEY);
          if (!raw) return 0;
          const data = JSON.parse(raw);
          const entry = data?.[siteId2];
          if (!entry?.until) return 0;
          return Math.max(0, entry.until - Date.now());
        } catch {
          return 0;
        }
      }
    };
  }

  // runtime/debug.js
  var DEBUG_KEY = "ns_debug";
  var LOG_PREFIX = "[ShortStopper]";
  var debugEnabled = null;
  function isDebugEnabled() {
    if (debugEnabled !== null) return debugEnabled;
    try {
      debugEnabled = sessionStorage.getItem(DEBUG_KEY) === "1";
    } catch {
      debugEnabled = false;
    }
    return debugEnabled;
  }
  function enableDebug() {
    try {
      sessionStorage.setItem(DEBUG_KEY, "1");
      debugEnabled = true;
      console.info(LOG_PREFIX, "Debug mode enabled. Refresh to see full logs.");
    } catch {
    }
  }
  function disableDebug() {
    try {
      sessionStorage.removeItem(DEBUG_KEY);
      debugEnabled = false;
      console.info(LOG_PREFIX, "Debug mode disabled.");
    } catch {
    }
  }
  function debugLog(category, data = {}) {
    if (!isDebugEnabled()) return;
    const timestamp = (/* @__PURE__ */ new Date()).toISOString().slice(11, 23);
    console.debug(LOG_PREFIX, `[${timestamp}]`, category, data);
  }
  function getDiagnostics() {
    return {
      debugEnabled: isDebugEnabled(),
      url: location.href,
      hostname: location.hostname,
      pathname: location.pathname,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      userAgent: navigator.userAgent,
      extensionId: typeof chrome !== "undefined" ? chrome.runtime?.id : "unknown"
    };
  }
  if (typeof window !== "undefined") {
    try {
      Object.defineProperty(window, "nsDebug", {
        get() {
          return {
            enable: enableDebug,
            disable: disableDebug,
            diagnostics: getDiagnostics,
            isEnabled: isDebugEnabled
          };
        },
        configurable: true
      });
    } catch {
    }
  }

  // policy/route_policy.js
  function normalizePath(pathname) {
    const raw = String(pathname || "");
    return raw.startsWith("/") ? raw : `/${raw}`;
  }
  function splitPath(pathname) {
    return normalizePath(pathname).toLowerCase().split("/").filter(Boolean);
  }
  function hasPrefix(pathname, prefix) {
    return normalizePath(pathname).toLowerCase().startsWith(prefix);
  }
  function extractShortsVideoId(pathname) {
    const rawParts = normalizePath(pathname).split("/").filter(Boolean);
    if (rawParts[0]?.toLowerCase() === "shorts" && rawParts[1]) {
      const videoId = rawParts[1].split("?")[0].split("#")[0];
      if (/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return videoId;
      }
    }
    return null;
  }
  function classifyYouTube(pathname) {
    const parts = splitPath(pathname);
    if (parts[0] === "feed" && parts[1] === "shorts") {
      return { action: "block", reason: "shorts_feed", isFeed: true };
    }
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
    if (parts[0]?.startsWith("@") && parts[1] === "shorts") {
      return { action: "block", reason: "channel_shorts_tab", isFeed: true };
    }
    if ((parts[0] === "channel" || parts[0] === "c" || parts[0] === "user") && parts[2] === "shorts") {
      return { action: "block", reason: "channel_shorts_tab", isFeed: true };
    }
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
    if (parts.length === 0 || pathname === "/") {
      return { action: "allow", reason: "home" };
    }
    return { action: "allow", reason: "non_shorts" };
  }
  var IG_RESERVED = /* @__PURE__ */ new Set([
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
  function isInstagramProfilePath(parts) {
    if (!parts.length) return false;
    if (IG_RESERVED.has(parts[0])) return false;
    if (parts.length === 1) return true;
    return parts[1] !== "reels";
  }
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
      return { action: "block", reason: "profile_reels_tab", isFeed: true };
    }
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
    if (parts[1] === "reels" || parts[1] === "reels_tab") {
      return { action: "block", reason: "profile_reels_tab", isFeed: true };
    }
    if (parts[0] === "watch" && parts[1] !== "reels") return { action: "allow", reason: "watch" };
    if (parts[0] === "marketplace") return { action: "allow", reason: "marketplace" };
    if (parts[0] === "groups") return { action: "allow", reason: "groups" };
    if (parts[0] === "events") return { action: "allow", reason: "events" };
    if (parts[0] === "gaming") return { action: "allow", reason: "gaming" };
    return { action: "allow", reason: "non_reels" };
  }
  function classifyTikTok(pathname) {
    const parts = splitPath(pathname);
    if (!parts.length) return { action: "block", reason: "home_feed", isFeed: true };
    if (parts[0] === "foryou" || parts[0] === "fyp") {
      return { action: "block", reason: "fyp", isFeed: true };
    }
    if (parts[0]?.startsWith("@") && parts[1] === "video") {
      return { action: "block", reason: "video", isFeed: false };
    }
    if (parts[0] === "explore" || parts[0] === "discover" || parts[0] === "trending") {
      return { action: "block", reason: "feed", isFeed: true };
    }
    if (parts[0] === "search") return { action: "allow", reason: "search" };
    if (parts[0] === "setting" || parts[0] === "settings") return { action: "allow", reason: "settings" };
    if (parts[0] === "login" || parts[0] === "signup") return { action: "allow", reason: "auth" };
    if (parts[0]?.startsWith("@") && !parts[1]) return { action: "allow", reason: "profile" };
    return { action: "block", reason: "default_block", isFeed: true };
  }
  function classifySnapchat(pathname) {
    const parts = splitPath(pathname);
    if (!parts.length) return { action: "allow", reason: "landing" };
    if (parts[0] === "spotlight" || parts[0].startsWith("@") && parts[1] === "spotlight") {
      return { action: "block", reason: "spotlight", isFeed: true };
    }
    if (parts[0] === "add") return { action: "allow", reason: "add_friend" };
    if (parts[0] === "discover") return { action: "allow", reason: "discover" };
    return { action: "allow", reason: "non_spotlight" };
  }
  function classifyPinterest(pathname) {
    const parts = splitPath(pathname);
    if (!parts.length) return { action: "allow", reason: "landing" };
    if (parts[0] === "watch") {
      return { action: "block", reason: "watch", isFeed: true };
    }
    if (parts[0] === "pin") return { action: "allow", reason: "pin" };
    if (parts[0] === "search") return { action: "allow", reason: "search" };
    if (parts[0] === "ideas") return { action: "allow", reason: "ideas" };
    return { action: "allow", reason: "non_watch" };
  }
  function classifyRoute(siteId2, url) {
    let pathname = "/";
    try {
      pathname = new URL(url).pathname || "/";
    } catch {
      pathname = "/";
    }
    switch (siteId2) {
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
      default:
        return { action: "unknown", reason: "no_policy" };
    }
  }

  // policy/shorts.js
  function parseShortsPath(pathname) {
    const parts = String(pathname || "").split("/").filter(Boolean);
    if (parts[0] === "shorts") return { isShorts: true, id: parts[1] || null, kind: "shorts" };
    if (parts[0] === "feed" && parts[1] === "shorts") return { isShorts: true, id: null, kind: "feed_shorts" };
    return { isShorts: false, id: null, kind: "" };
  }

  // policy/shortform.js
  function hostMatches(host, domain) {
    return host === domain || host.endsWith(`.${domain}`);
  }
  function normalizePath2(pathname) {
    const p = String(pathname || "");
    return p.startsWith("/") ? p : `/${p}`;
  }
  function parseInstagramPath(pathname) {
    const p = normalizePath2(pathname);
    const parts = p.split("/").filter(Boolean);
    if (!parts.length) return { isShortForm: false, id: null, kind: "" };
    if (parts[0] === "reels") return { isShortForm: true, id: null, kind: "reels_feed" };
    if (parts[0] === "reel") return { isShortForm: true, id: parts[1] || null, kind: "reel" };
    if (parts[0] === "explore" && parts[1] === "reels") return { isShortForm: true, id: null, kind: "explore_reels" };
    return { isShortForm: false, id: null, kind: "" };
  }
  function parseFacebookPath(pathname) {
    const p = normalizePath2(pathname);
    const parts = p.split("/").filter(Boolean);
    if (!parts.length) return { isShortForm: false, id: null, kind: "" };
    if (parts[0] === "reels") return { isShortForm: true, id: null, kind: "reels_feed" };
    if (parts[0] === "reel") return { isShortForm: true, id: parts[1] || null, kind: "reel" };
    if (parts[0] === "watch" && parts[1] === "reels") {
      return { isShortForm: true, id: parts[2] || null, kind: "watch_reels" };
    }
    return { isShortForm: false, id: null, kind: "" };
  }
  function parseTikTokPath(pathname) {
    const p = normalizePath2(pathname);
    const parts = p.split("/").filter(Boolean);
    if (!parts.length) return { isShortForm: false, id: null, kind: "" };
    if (parts[0] === "foryou" || parts[0] === "fyp") {
      return { isShortForm: true, id: null, kind: "fyp" };
    }
    if (parts[0]?.startsWith("@") && parts[1] === "video") {
      return { isShortForm: true, id: parts[2] || null, kind: "video" };
    }
    if (parts[0] === "explore" || parts[0] === "discover") {
      return { isShortForm: true, id: null, kind: "explore" };
    }
    if (parts[0]?.startsWith("@") && !parts[1]) {
      return { isShortForm: false, id: null, kind: "" };
    }
    if (parts[0] === "search" || parts[0] === "setting" || parts[0] === "login" || parts[0] === "signup") {
      return { isShortForm: false, id: null, kind: "" };
    }
    return { isShortForm: true, id: null, kind: "default" };
  }
  function parseSnapchatPath(pathname) {
    const p = normalizePath2(pathname);
    const parts = p.split("/").filter(Boolean);
    if (!parts.length) return { isShortForm: false, id: null, kind: "" };
    if (parts[0] === "spotlight") return { isShortForm: true, id: parts[1] || null, kind: "spotlight" };
    return { isShortForm: false, id: null, kind: "" };
  }
  function parsePinterestPath(pathname) {
    const p = normalizePath2(pathname);
    const parts = p.split("/").filter(Boolean);
    if (!parts.length) return { isShortForm: false, id: null, kind: "" };
    if (parts[0] === "watch") return { isShortForm: true, id: parts[1] || null, kind: "watch" };
    return { isShortForm: false, id: null, kind: "" };
  }
  var SHORTFORM_SITES = {
    youtube: {
      id: "youtube",
      label: "YouTube Shorts",
      home: "https://www.youtube.com/",
      domains: ["youtube.com"]
    },
    instagram: {
      id: "instagram",
      label: "Instagram Reels",
      home: "https://www.instagram.com/",
      domains: ["instagram.com"]
    },
    facebook: {
      id: "facebook",
      label: "Facebook Reels",
      home: "https://www.facebook.com/",
      domains: ["facebook.com"]
    },
    tiktok: {
      id: "tiktok",
      label: "TikTok",
      home: "https://www.tiktok.com/",
      domains: ["tiktok.com"]
    },
    snapchat: {
      id: "snapchat",
      label: "Snapchat Spotlight",
      home: "https://www.snapchat.com/",
      domains: ["snapchat.com"]
    },
    pinterest: {
      id: "pinterest",
      label: "Pinterest Watch",
      home: "https://www.pinterest.com/",
      domains: ["pinterest.com"]
    }
  };
  function siteFromHost(host) {
    const h = String(host || "").toLowerCase();
    for (const site of Object.values(SHORTFORM_SITES)) {
      for (const domain of site.domains) {
        if (hostMatches(h, domain)) return site.id;
      }
    }
    return null;
  }
  function getSiteConfig(siteId2) {
    return SHORTFORM_SITES[siteId2] || null;
  }
  function parseShortFormPath(siteId2, pathname) {
    switch (siteId2) {
      case "youtube": {
        const parsed = parseShortsPath(pathname);
        return { isShortForm: !!parsed.isShorts, id: parsed.id, kind: parsed.kind };
      }
      case "instagram":
        return parseInstagramPath(pathname);
      case "facebook":
        return parseFacebookPath(pathname);
      case "tiktok":
        return parseTikTokPath(pathname);
      case "snapchat":
        return parseSnapchatPath(pathname);
      case "pinterest":
        return parsePinterestPath(pathname);
      default:
        return { isShortForm: false, id: null, kind: "" };
    }
  }

  // policy/decision.js
  function resolveRoutePolicy(siteId2, url, pathname) {
    const policy = classifyRoute(siteId2, url);
    if (policy.action !== "unknown") return policy;
    const parsed = parseShortFormPath(siteId2, pathname);
    if (parsed.isShortForm) {
      return { action: "block", reason: parsed.kind || "shortform", isFeed: true };
    }
    return { action: "allow", reason: "non_shortform" };
  }
  function shouldBlockRoute(effective2, policy, siteId2, currentUrl) {
    if (!effective2?.enabled) return { block: false, reason: "disabled" };
    if (!effective2.redirectShorts) return { block: false, reason: "redirect_off" };
    if (policy.action !== "block") return { block: false, reason: "allowed" };
    if (!effective2.__redirectEnabled) return { block: false, reason: "mode_off" };
    let redirectUrl = null;
    if (policy.convertUrl) {
      try {
        redirectUrl = new URL(policy.convertUrl, currentUrl).href;
      } catch {
        redirectUrl = null;
      }
    }
    return {
      block: true,
      reason: policy.reason || "blocked",
      redirectUrl
    };
  }
  function isSafeRedirectTarget(siteId2, targetUrl) {
    try {
      const policy = classifyRoute(siteId2, targetUrl);
      return policy.action !== "block";
    } catch {
      return false;
    }
  }

  // policy/settings_policy.js
  var SITE_SETTING_KEYS = {
    youtube: "blockYouTubeShorts",
    instagram: "blockInstagramReels",
    facebook: "blockFacebookReels",
    tiktok: "blockTikTok",
    snapchat: "blockSnapchatSpotlight",
    pinterest: "blockPinterestWatch"
  };
  function isWhitelisted(settings2, channelKey) {
    const list = Array.isArray(settings2.channelWhitelist) ? settings2.channelWhitelist : [];
    const ck = normalizeKey(channelKey);
    return !!ck && list.some((x) => normalizeKey(x) === ck);
  }
  function computeMode(settings2, channelKey) {
    const overrides = settings2.channelOverrides || {};
    const raw = channelKey ? overrides[channelKey] : null;
    if (raw && VALID_CHANNEL_MODES.has(raw)) return raw;
    if (settings2.whitelistMode) return isWhitelisted(settings2, channelKey) ? "off" : "both";
    return "both";
  }
  function resolveEffectiveSettings(settings2, channelKey) {
    const mode = computeMode(settings2, channelKey);
    const enabled = !!settings2.enabled && mode !== "off";
    const hideEnabled = enabled && (mode === "hide" || mode === "both");
    const redirectEnabled = enabled && (mode === "redirect" || mode === "both");
    return {
      ...settings2,
      enabled,
      hideShelves: hideEnabled && !!settings2.hideShelves,
      hideLinks: hideEnabled && !!settings2.hideLinks,
      hideSidebarEntry: hideEnabled && !!settings2.hideSidebarEntry,
      hideChannelShortsTab: hideEnabled && !!settings2.hideChannelShortsTab,
      __channelKey: channelKey || null,
      __mode: mode,
      __redirectEnabled: redirectEnabled
    };
  }
  function isSiteEnabled(settings2, siteId2) {
    if (!settings2?.enabled) return false;
    const key = SITE_SETTING_KEYS[siteId2];
    if (!key) return false;
    return settings2[key] !== false;
  }

  // ui/root_flags.js
  var wanted = /* @__PURE__ */ new Map();
  var keeper = null;
  function apply(root) {
    for (const [name, value] of wanted) {
      if (value === null) {
        if (root.hasAttribute(name)) root.removeAttribute(name);
      } else if (root.getAttribute(name) !== value) {
        root.setAttribute(name, value);
      }
    }
  }
  function setRootMarks(marks) {
    const root = document.documentElement;
    for (const [name, value] of Object.entries(marks)) wanted.set(name, value);
    apply(root);
    keeper ??= new MutationObserver(() => apply(root));
    keeper.disconnect();
    keeper.observe(root, { attributes: true, attributeFilter: [...wanted.keys()] });
  }
  function setRootFlags(effective2) {
    setRootMarks({
      "data-ns-enabled": String(!!effective2.enabled),
      "data-ns-hide-shelves": String(!!effective2.hideShelves),
      "data-ns-hide-links": String(!!effective2.hideLinks),
      "data-ns-hide-sidebar": String(!!effective2.hideSidebarEntry),
      "data-ns-hide-channel-tab": String(!!effective2.hideChannelShortsTab),
      "data-ns-site": effective2.__siteId || ""
    });
  }

  // ui/page_visibility.js
  function pauseMedia(event) {
    if (event.target instanceof HTMLMediaElement) event.target.pause();
  }
  function hardHidePage() {
    try {
      setRootMarks({ "data-ns-preblock": "true" });
      document.addEventListener("play", pauseMedia, true);
      for (const media of document.querySelectorAll("video, audio")) media.pause();
    } catch {
    }
  }
  function unhidePage() {
    try {
      setRootMarks({ "data-ns-preblock": null });
      document.removeEventListener("play", pauseMedia, true);
    } catch {
    }
  }

  // ui/overlay.js
  var OVERLAY_ID = "ns-block-overlay";
  var TITLE_ID = "ns-block-title";
  var BODY_ID = "ns-block-body";
  var ACTIONS_ID = "ns-block-actions";
  var BACK_ID = "ns-block-back";
  var ALLOW_ID = "ns-block-allow";
  var OPTIONS_ID = "ns-block-options";
  function ensureOverlayElements() {
    let overlay = document.getElementById(OVERLAY_ID);
    if (!overlay) {
      overlay = document.createElement("dialog");
      overlay.id = OVERLAY_ID;
      document.documentElement.appendChild(overlay);
    }
    let title = overlay.querySelector(`#${TITLE_ID}`);
    let body = overlay.querySelector(`#${BODY_ID}`);
    let back = overlay.querySelector(`#${BACK_ID}`);
    let allow = overlay.querySelector(`#${ALLOW_ID}`);
    let options = overlay.querySelector(`#${OPTIONS_ID}`);
    if (!title || !body || !back || !allow || !options) {
      overlay.textContent = "";
      const card = document.createElement("div");
      card.id = "ns-block-card";
      overlay.setAttribute("aria-labelledby", TITLE_ID);
      overlay.setAttribute("aria-describedby", BODY_ID);
      title = document.createElement("div");
      title.id = TITLE_ID;
      body = document.createElement("div");
      body.id = BODY_ID;
      const actions = document.createElement("div");
      actions.id = ACTIONS_ID;
      back = document.createElement("button");
      back.id = BACK_ID;
      back.className = "ns-block-btn ns-block-main";
      back.type = "button";
      back.textContent = "Go back";
      allow = document.createElement("button");
      allow.id = ALLOW_ID;
      allow.className = "ns-block-btn";
      allow.type = "button";
      allow.textContent = "Allow once (10 min)";
      options = document.createElement("button");
      options.id = OPTIONS_ID;
      options.className = "ns-block-btn";
      options.type = "button";
      options.textContent = "Open settings";
      actions.appendChild(back);
      actions.appendChild(allow);
      actions.appendChild(options);
      card.appendChild(title);
      card.appendChild(body);
      card.appendChild(actions);
      overlay.appendChild(card);
    }
    return { overlay, title, body, back, allow, options };
  }
  function isBlockOverlayOpen() {
    return !!document.getElementById(OVERLAY_ID);
  }
  function clearBlockOverlay() {
    const overlay = document.getElementById(OVERLAY_ID);
    if (overlay) overlay.remove();
  }
  function showBlockOverlay({ label, note, onBack, onAllowOnce, onOptions }) {
    const { overlay, title, body, back, allow, options } = ensureOverlayElements();
    title.textContent = `${label} ${label.endsWith("s") ? "are" : "is"} blocked`;
    body.textContent = `${note || "The rest of the site still works."} You can change this anytime in settings.`;
    back.onclick = onBack;
    allow.onclick = onAllowOnce;
    options.onclick = onOptions;
    overlay.oncancel = (event) => {
      event.preventDefault();
      onBack();
    };
    if (!overlay.open) overlay.showModal();
  }

  // platform/chrome.js
  function getRuntimeId() {
    return chrome?.runtime?.id || "";
  }
  function sendRuntimeMessage(msg) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (value) => {
        if (settled) return;
        settled = true;
        resolve(value);
      };
      const timer = setTimeout(() => done(null), 2e3);
      try {
        chrome.runtime.sendMessage(msg, (response) => {
          clearTimeout(timer);
          if (chrome.runtime.lastError) {
            done(null);
            return;
          }
          done(response);
        });
      } catch {
        clearTimeout(timer);
        done(null);
      }
    });
  }
  function addRuntimeMessageListener(handler) {
    return chrome.runtime.onMessage.addListener(handler);
  }
  function getSync(keys) {
    return chrome.storage.sync.get(keys);
  }
  function addStorageChangeListener(handler) {
    return chrome.storage.onChanged.addListener(handler);
  }

  // platform/messages.js
  var CONTENT_MESSAGE_TYPES = /* @__PURE__ */ new Set([
    "ns.getChannelKey",
    "ns.getEffective",
    "ns.reapply",
    "ns.enableBypass",
    "ns.disableBypass",
    "ns.getBypassStatus"
  ]);
  function getMessageType(msg, allowed) {
    if (!msg || typeof msg !== "object") return null;
    if (Array.isArray(msg)) return null;
    const type = msg.type;
    if (typeof type !== "string") return null;
    if (!allowed.has(type)) return null;
    if (!/^[a-zA-Z0-9._-]+$/.test(type)) return null;
    return type;
  }

  // adapters/chrome/storage.js
  async function getSettings() {
    const s = await getSync(DEFAULT_SETTINGS);
    return sanitizeSettings(s);
  }

  // runtime/ad_blocker.js
  var AD_MARK = "data-ns-ad";
  var SKIP_MARK = "data-ns-skipping-ad";
  var AD_LABELS = /* @__PURE__ */ new Set([
    "ad",
    "sponsored",
    "promoted",
    "anuncio",
    "publicidad",
    "patrocinado",
    "promocionado",
    "sponsoris\xE9",
    "sponsoris\xE9e",
    "publicit\xE9",
    "anzeige",
    "gesponsert",
    "sponsorizzato",
    "annuncio",
    "publicidade",
    "promovido",
    "gesponsord",
    "advertentie",
    "sponsorowane",
    "reklama",
    "sponsrad",
    "sponset",
    "sponsoreret",
    "sponsorlu",
    "\u0440\u0435\u043A\u043B\u0430\u043C\u0430",
    "\u5E83\u544A",
    "\uAD11\uACE0",
    "\u8D5E\u52A9\u5185\u5BB9",
    "\u8D0A\u52A9",
    "\u5E7F\u544A",
    "\u5EE3\u544A",
    "\u0625\u0639\u0644\u0627\u0646",
    "\u0645\u064F\u0645\u0648\u064E\u0651\u0644",
    "\u0645\u0645\u0648\u0644",
    "\u092A\u094D\u0930\u093E\u092F\u094B\u091C\u093F\u0924"
  ]);
  var AD_RULES = {
    // YouTube's ad elements are hidden by the stylesheet. They are listed here to be counted.
    youtube: {
      cards: "ytd-ad-slot-renderer, ytd-companion-slot-renderer, ytd-player-legacy-desktop-watch-ads-renderer, ytd-promoted-sparkles-web-renderer, ytd-display-ad-renderer, ytd-search-pyv-renderer, #masthead-ad",
      always: true
    },
    instagram: {
      cards: "article",
      labels: "span, a",
      before: "section",
      ignore: "ul, h1"
    },
    facebook: {
      cards: '[role="feed"] > div, [data-pagelet^="FeedUnit_"], div[aria-posinset]',
      labels: "a[href], span[aria-labelledby]",
      before: '[data-ad-preview="message"], [data-ad-comet-preview="message"], [data-ad-rendering-role="story_message"]',
      ignore: '[role="article"] [role="article"], h2, h3, h4'
    },
    tiktok: {
      cards: '[data-e2e="search_top-item"], [data-e2e="search_video-item"], [id^="grid-item-container"], [data-e2e="recommend-list-item-container"]',
      labels: "span, p, div",
      ignore: 'a[href*="/@"], [data-e2e="search-card-video-caption"], [data-e2e="search-card-desc"]'
    },
    pinterest: {
      cards: "[data-grid-item], [data-test-id='pin']",
      labels: "span, div, a",
      ignore: "h1, h2, h3, [data-test-id='pinrep-footer-organic-title']"
    }
  };
  var SEEN_KEY = "ns_ads";
  var SEEN_MAX = 300;
  var COUNT_DELAY_MS = 1e3;
  var active = false;
  var siteId = "";
  var onBlocked = (_amount) => {
  };
  var waiting = /* @__PURE__ */ new Set();
  var countTimer = 0;
  function adNumber(card) {
    const links = [...card.querySelectorAll("a[href]")].map((a) => (a.getAttribute("href") || "").split(/[?#]/)[0]);
    const text = (card.textContent || "").replace(/[\d\s]+/g, " ").slice(0, 160);
    let hash = 5381;
    for (const char of `${links.slice(0, 4).join(" ")}|${text}`) hash = (hash * 33 ^ char.charCodeAt(0)) >>> 0;
    return hash;
  }
  function readSeen() {
    try {
      const list = JSON.parse(sessionStorage.getItem(SEEN_KEY) || "[]");
      return Array.isArray(list) ? list.filter(Number.isInteger) : [];
    } catch {
      return [];
    }
  }
  function countWaiting() {
    countTimer = 0;
    const seen = new Set(readSeen());
    let fresh = 0;
    for (const card of waiting) {
      if (!card.isConnected || !(card.textContent || "").trim()) continue;
      const number = adNumber(card);
      if (seen.has(number)) continue;
      seen.add(number);
      fresh++;
    }
    waiting.clear();
    if (!fresh) return;
    try {
      sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-SEEN_MAX)));
    } catch {
    }
    onBlocked(fresh);
  }
  function countLater(card) {
    if (card.parentElement?.closest(AD_RULES[siteId].cards)) return;
    waiting.add(card);
    countTimer ||= setTimeout(countWaiting, COUNT_DELAY_MS);
  }
  function isAdLabel(text) {
    const clean = String(text || "").replace(/[\s\u00a0\u200b-\u200f·•]+/g, " ").trim().toLowerCase();
    return clean.length > 0 && clean.length < 24 && AD_LABELS.has(clean);
  }
  function seenText(el) {
    if (!el.children.length) return el.textContent || "";
    if ((el.textContent || "").length > 200) return "";
    const parts = [];
    const visit = (node, order) => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
          parts.push({ order, text: child.textContent });
          continue;
        }
        if (child.nodeType !== Node.ELEMENT_NODE) continue;
        const style = getComputedStyle(child);
        if (style.display === "none" || style.visibility === "hidden" || style.position === "absolute" || style.opacity === "0") continue;
        visit(child, Number(style.order) || order);
      }
    };
    visit(el, 0);
    return parts.map((part, at) => ({ ...part, at })).sort((a, b) => a.order - b.order || a.at - b.at).map((part) => part.text).join("");
  }
  function labelTexts(el) {
    const texts = [el.getAttribute("aria-label"), seenText(el)];
    const named = [el, ...el.querySelectorAll("[aria-labelledby]")].flatMap((node) => (node.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean));
    for (const id of named) texts.push(document.getElementById(id)?.textContent);
    for (const use of el.querySelectorAll("svg use")) {
      const ref = use.getAttribute("href") || use.getAttribute("xlink:href") || "";
      if (ref.startsWith("#")) texts.push(document.getElementById(ref.slice(1))?.textContent);
    }
    return texts;
  }
  function isAdCard(card, rule) {
    const body = rule.before ? card.querySelector(rule.before) : null;
    for (const el of card.querySelectorAll(rule.labels)) {
      if (body && !(el.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
      if (rule.ignore && el.closest(rule.ignore)) continue;
      if (labelTexts(el).some(isAdLabel)) return true;
    }
    return false;
  }
  function hideLabelledAds(roots) {
    const rule = active && AD_RULES[siteId];
    if (!rule) return;
    const cards = /* @__PURE__ */ new Set();
    for (const root of roots) {
      for (const card of root.querySelectorAll?.(rule.cards) || []) cards.add(card);
      const outer = root.closest?.(rule.cards);
      if (outer) cards.add(outer);
    }
    for (const card of cards) {
      if (rule.always) {
        if ((card.textContent || "").trim() && !card.hasAttribute(AD_MARK)) {
          card.setAttribute(AD_MARK, "");
          countLater(card);
        }
      } else if (isAdCard(card, rule)) {
        if (!card.hasAttribute(AD_MARK)) countLater(card);
        card.setAttribute(AD_MARK, "");
      } else {
        card.removeAttribute(AD_MARK);
      }
    }
  }
  var AD_SPEED = 16;
  var COVER_LIMIT_MS = 8e3;
  var speeding = /* @__PURE__ */ new WeakMap();
  var listening = false;
  function shownSecondsLeft(player) {
    const times = [];
    const labels = player.querySelectorAll('[class*="ytp-ad-duration-remaining"], [class*="ytp-ad-duration-remaining"] *');
    for (const el of labels.length ? labels : player.querySelectorAll(".video-ads *, .ytp-ad-module *")) {
      const match = !el.children.length && el.textContent.match(/^\D*(\d{1,2}):(\d{2})\D*$/);
      if (match) times.push(Number(match[1]) * 60 + Number(match[2]));
    }
    return new Set(times).size === 1 ? times[0] : null;
  }
  function isInAd(player) {
    return player.classList.contains("ad-showing") || player.classList.contains("ad-interrupting");
  }
  function finishAd(player, video, state) {
    speeding.delete(video);
    state.watcher.disconnect();
    player.removeAttribute(SKIP_MARK);
    const sameStream = video.currentSrc === state.src && video.duration - video.currentTime > 5;
    const at = video.currentTime;
    if (video.playbackRate === AD_SPEED) video.playbackRate = state.rate;
    if (sameStream) video.currentTime = at;
    video.muted = state.muted;
  }
  function onPlayerEvent(event) {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement)) return;
    const player = video.closest(".html5-video-player");
    if (!player) return;
    const inAd = isInAd(player);
    let state = speeding.get(video);
    if (!active || !inAd) {
      if (state) finishAd(player, video, state);
      return;
    }
    if (!state) {
      const watcher = new MutationObserver(() => {
        const current = speeding.get(video);
        if (current && !isInAd(player)) finishAd(player, video, current);
      });
      state = { rate: video.playbackRate, muted: video.muted, src: video.currentSrc, since: Date.now(), soughtAt: 0, ad: "", watcher };
      speeding.set(video, state);
      watcher.observe(player, { attributes: true, attributeFilter: ["class"] });
      onBlocked(1);
    }
    if (Number.isFinite(video.duration)) {
      const ad = `${video.currentSrc}|${Math.round(video.duration)}`;
      if (event.type === "loadedmetadata" && state.ad && state.ad !== ad) {
        onBlocked(1);
        state.since = Date.now();
        state.soughtAt = 0;
      }
      if (event.type === "loadedmetadata" || !state.ad) state.ad = ad;
    }
    if (Date.now() - state.since < COVER_LIMIT_MS) player.setAttribute(SKIP_MARK, "");
    else player.removeAttribute(SKIP_MARK);
    if (!video.muted) video.muted = true;
    if (video.playbackRate !== AD_SPEED) video.playbackRate = AD_SPEED;
    const left = shownSecondsLeft(player);
    const real = video.duration - video.currentTime;
    if (left !== null && Number.isFinite(real) && real > 1 && Math.abs(real - left) <= 2 && Date.now() - state.soughtAt > 1e3) {
      state.soughtAt = Date.now();
      video.currentTime = video.duration;
    }
  }
  var PLAYER_EVENTS = ["loadedmetadata", "playing", "timeupdate", "ended"];
  function setAdBlocking(on, site, report = () => {
  }) {
    active = on;
    siteId = site;
    onBlocked = report;
    setRootMarks({ "data-ns-hide-ads": String(on) });
    if (!on) {
      for (const card of document.querySelectorAll(`[${AD_MARK}]`)) card.removeAttribute(AD_MARK);
    }
    if (site !== "youtube") return;
    if (on && !listening) {
      for (const name of PLAYER_EVENTS) document.addEventListener(name, onPlayerEvent, true);
      listening = true;
    }
    if (listening) for (const video of document.querySelectorAll(".html5-video-player video")) onPlayerEvent({ target: video });
    if (!on && listening) {
      for (const name of PLAYER_EVENTS) document.removeEventListener(name, onPlayerEvent, true);
      listening = false;
    }
  }

  // adapters/chrome/content_module.js
  var SITE_LINK_SELECTORS = {
    youtube: [
      'a[href^="/shorts/"]',
      'a[href^="/feed/shorts"]',
      'a[href*="youtube.com/shorts/"]',
      'a[href*="youtube.com/feed/shorts"]'
    ],
    // Instagram also puts the person's name first: /name/reel/ID
    instagram: ['a[href*="/reel/"]', 'a[href*="/reels"]'],
    facebook: [
      'a[href^="/reel/"]',
      'a[href^="/reels"]',
      'a[href^="/watch/reels"]',
      'a[href*="/reels_tab"]',
      'a[href*="facebook.com/reel/"]',
      'a[href*="facebook.com/reels"]',
      'a[href*="facebook.com/watch/reels"]'
    ],
    snapchat: ['a[href*="/spotlight"]'],
    pinterest: ['a[href^="/watch"]', 'a[href*="pinterest.com/watch"]'],
    tiktok: [
      'a[href*="/video/"]',
      'a[href*="tiktok.com/@"]'
      // Catches user profiles too, but policy check will sort it out
    ]
  };
  var SITE_CARD_SELECTORS = {
    // Checked in order: the outer card first, so no empty box is left behind.
    youtube: [
      "ytd-rich-item-renderer,ytd-video-renderer,ytd-grid-video-renderer,ytd-compact-video-renderer",
      "ytm-shorts-lockup-view-model-v2,ytm-shorts-lockup-view-model,yt-lockup-view-model"
    ],
    instagram: ["article,div[role='presentation']"],
    facebook: ["div[role='article']"]
  };
  var SHORTS_LABEL_REPLACEMENT = "Slop";
  var NAV_LABEL_RULES = {
    youtube: {
      label: "Shorts",
      replacement: SHORTS_LABEL_REPLACEMENT,
      entrySelectors: [
        "ytd-guide-entry-renderer",
        "ytd-mini-guide-entry-renderer",
        "yt-chip-cloud-chip-renderer"
        // the "Shorts" filter above search results
      ],
      hrefIncludes: ["/shorts", "/feed/shorts"]
    },
    instagram: {
      label: "Reels",
      replacement: SHORTS_LABEL_REPLACEMENT,
      anchorSelectors: [
        'nav a[href^="/reels"]',
        'nav a[href^="/reel/"]',
        'a[href*="instagram.com/reels"]',
        'a[href*="instagram.com/reel/"]'
      ],
      hrefIncludes: ["/reels", "/reel/"]
    },
    facebook: {
      label: "Reels",
      replacement: SHORTS_LABEL_REPLACEMENT,
      anchorSelectors: [
        'div[role="navigation"] a[href*="/reels"]',
        'div[role="navigation"] a[href*="/reel/"]',
        'div[role="navigation"] a[href*="/watch/reels"]',
        'a[href*="facebook.com/reels"]',
        'a[href*="facebook.com/reel/"]',
        'a[href*="facebook.com/watch/reels"]'
      ],
      hrefIncludes: ["/reels", "/reel/", "/watch/reels"]
    },
    snapchat: {
      label: "Spotlight",
      replacement: SHORTS_LABEL_REPLACEMENT,
      anchorSelectors: ['nav a[href*="/spotlight"]', 'a[href*="snapchat.com/spotlight"]'],
      hrefIncludes: ["/spotlight"]
    },
    pinterest: {
      label: "Watch",
      replacement: SHORTS_LABEL_REPLACEMENT,
      anchorSelectors: ['nav a[href^="/watch"]', 'a[href*="pinterest.com/watch"]'],
      hrefIncludes: ["/watch"]
    }
  };
  var ROUTE_DEBOUNCE_MS = 90;
  var BLOCK_REPEAT_MS = 900;
  var MUTATION_BATCH_MS = 50;
  var blockGate = createBlockGate(BLOCK_REPEAT_MS);
  var bypassManager = createBypassManager();
  var routeCache = createRouteCache({ ttlMs: 1500, maxEntries: 48 });
  var settings = { ...DEFAULT_SETTINGS };
  var effective = null;
  var navToken = 0;
  var linkObserver = null;
  var scheduleRouteCheck = null;
  var pendingMutations = [];
  var adsActive = false;
  var mutationFlushTimer = null;
  var SETTINGS_KEYS_THAT_AFFECT_CONTENT = /* @__PURE__ */ new Set([
    "enabled",
    "blockYouTubeShorts",
    "blockInstagramReels",
    "blockFacebookReels",
    "blockTikTok",
    "blockSnapchatSpotlight",
    "blockPinterestWatch",
    "redirectShorts",
    "hideShelves",
    "hideLinks",
    "hideSidebarEntry",
    "hideChannelShortsTab",
    "hideAds",
    "whitelistMode",
    "channelWhitelist",
    "channelOverrides"
  ]);
  function getSiteId() {
    return siteFromHost(location.hostname);
  }
  function getCurrentChannelKey(siteId2) {
    if (siteId2 !== "youtube") return null;
    const urlKey = channelKeyFromUrl(location.href);
    if (urlKey) return urlKey;
    if (!shouldAttemptDomChannelKey(location.pathname)) return null;
    return channelKeyFromDom(document);
  }
  function needsChannel(settings2, siteId2) {
    if (siteId2 !== "youtube") return false;
    return !!settings2.whitelistMode || settings2.channelOverrides && Object.keys(settings2.channelOverrides).length > 0;
  }
  async function getChannelKeyWithOptionalWait(settings2, siteId2) {
    let channelKey = getCurrentChannelKey(siteId2);
    if (!channelKey && needsChannel(settings2, siteId2) && shouldAttemptDomChannelKey(location.pathname)) {
      await new Promise((r) => setTimeout(r, 120));
      channelKey = getCurrentChannelKey(siteId2);
    }
    return channelKey;
  }
  function bumpBlocked2(amount, siteId2, isAd = false) {
    sendRuntimeMessage({ type: "ns.bumpBlocked", amount, sourceKey: `site:${siteId2}`, isAd });
  }
  var reloadedUrl = performance.getEntriesByType?.("navigation")[0]?.type === "reload" ? location.href : "";
  function countBlockedPage(siteId2) {
    const repeat = location.href === reloadedUrl || isBlockOverlayOpen() || !blockGate.shouldCount(location.href);
    reloadedUrl = "";
    if (!repeat) bumpBlocked2(1, siteId2);
  }
  function getPolicyForUrl(siteId2, url, pathname) {
    const cached = routeCache.get(url);
    if (cached) return cached;
    const policy = resolveRoutePolicy(siteId2, url, pathname);
    routeCache.set(url, policy);
    return policy;
  }
  function processMutationBatch() {
    if (!pendingMutations.length) return;
    if (adsActive) {
      hideLabelledAds(new Set(pendingMutations));
    }
    if (!effective?.enabled) {
      pendingMutations.length = 0;
      return;
    }
    const canHideLinks = !!effective.hideLinks;
    const canRename = !!NAV_LABEL_RULES[effective.__siteId];
    if (!canHideLinks && !canRename) {
      pendingMutations.length = 0;
      return;
    }
    const nodes = /* @__PURE__ */ new Set();
    for (const node of pendingMutations) {
      if (node instanceof HTMLElement) nodes.add(node);
    }
    pendingMutations.length = 0;
    for (const node of nodes) {
      if (canHideLinks) hideShortFormLinksOnce(node, effective);
      if (canRename) renameShortFormLabelsOnce(node, effective);
    }
  }
  function scheduleMutationFlush() {
    if (mutationFlushTimer) return;
    mutationFlushTimer = setTimeout(() => {
      mutationFlushTimer = null;
      processMutationBatch();
    }, MUTATION_BATCH_MS);
  }
  function cardFor(a, cardSelectors) {
    for (const selector of cardSelectors) {
      const card = a.closest(selector);
      if (!card) continue;
      const posts = /* @__PURE__ */ new Set();
      for (const link of card.querySelectorAll('a[href*="/reel/"], a[href*="/p/"]')) {
        posts.add((link.getAttribute("href") || "").match(/\/(?:reel|p)\/([^/?#]+)/)?.[1]);
      }
      return posts.size > 1 ? a : card;
    }
    return a;
  }
  function recheckHiddenCard(a, siteId2) {
    if (!a.hasAttribute("href")) return;
    const card = a.closest("[data-ns-hidden-link]");
    if (!card) return;
    const links = card.matches("a[href]") ? [card] : [...card.querySelectorAll("a[href]")];
    const blocked = links.some((link) => {
      try {
        const u = new URL(link.getAttribute("href"), location.origin);
        return siteFromHost(u.hostname) === siteId2 && getPolicyForUrl(siteId2, u.href, u.pathname).action === "block";
      } catch {
        return false;
      }
    });
    if (blocked) return;
    delete card.dataset.nsHiddenLink;
  }
  function hideShortFormLinksOnce(rootEl, effective2) {
    if (!effective2.enabled || !effective2.hideLinks) return;
    const siteId2 = effective2.__siteId;
    const selectors = SITE_LINK_SELECTORS[siteId2];
    if (!selectors || !selectors.length) return;
    const selector = selectors.join(",");
    const links = [...rootEl.querySelectorAll?.(selector) || []];
    if (rootEl.matches?.(selector)) links.push(rootEl);
    if (!links.length) return;
    const cardSelectors = SITE_CARD_SELECTORS[siteId2] || [];
    links.forEach((a) => {
      const raw = a.getAttribute("href") || "";
      if (!raw) return;
      let u;
      try {
        u = new URL(raw, location.origin);
      } catch {
        return;
      }
      const targetSite = siteFromHost(u.hostname);
      if (!targetSite || targetSite !== siteId2) return;
      const policy = getPolicyForUrl(siteId2, u.href, u.pathname);
      if (policy.action !== "block") return;
      const card = cardFor(a, cardSelectors);
      if (!("nsHiddenLink" in card.dataset)) card.dataset.nsHiddenLink = "";
    });
  }
  function anchorMatchesHref(anchor, includes) {
    if (!anchor || !includes?.length) return true;
    const raw = anchor.getAttribute("href") || "";
    if (!raw) return false;
    return includes.some((frag) => raw.includes(frag));
  }
  function isShortFormNavEntry(entry, rule) {
    const anchor = entry.querySelector("a[href]");
    if (anchor) return anchorMatchesHref(anchor, rule.hrefIncludes);
    const wanted2 = [rule.label.toLowerCase(), rule.replacement.toLowerCase()];
    for (const el of [entry, ...entry.querySelectorAll("*")]) {
      const labels = [el.getAttribute("title"), el.getAttribute("aria-label"), getDirectTextContent(el)];
      if (labels.some((text) => text && wanted2.includes(text.trim().toLowerCase()))) return true;
    }
    return false;
  }
  function replaceLabelText(root, label, replacement) {
    if (!root || root.dataset.nsRenamed === "1") return false;
    let did = false;
    const target = String(label || "").trim().toLowerCase();
    const replacementText = String(replacement || "");
    const aria = root.getAttribute("aria-label");
    if (aria && aria.trim().toLowerCase() === target) {
      root.setAttribute("aria-label", replacementText);
      did = true;
    }
    const title = root.getAttribute("title");
    if (title && title.trim().toLowerCase() === target) {
      root.setAttribute("title", replacementText);
      did = true;
    }
    const anchor = root.tagName === "A" ? root : root.querySelector("a");
    if (anchor) {
      const anchorAria = anchor.getAttribute("aria-label");
      if (anchorAria && anchorAria.trim().toLowerCase() === target) {
        anchor.setAttribute("aria-label", replacementText);
        did = true;
      }
      const anchorTitle = anchor.getAttribute("title");
      if (anchorTitle && anchorTitle.trim().toLowerCase() === target) {
        anchor.setAttribute("title", replacementText);
        did = true;
      }
    }
    const textSelectors = [
      "yt-formatted-string",
      "span",
      "div",
      "p",
      "a",
      "yt-icon-shape + span",
      // YouTube's new icon+label pattern
      "[class*='title']",
      "[class*='label']"
    ];
    const nodes = root.querySelectorAll(textSelectors.join(","));
    nodes.forEach((node) => {
      const directText = getDirectTextContent(node);
      if (directText && directText.toLowerCase() === target) {
        for (const child of node.childNodes) {
          if (child.nodeType === Node.TEXT_NODE) {
            const trimmed = child.textContent?.trim().toLowerCase();
            if (trimmed === target) {
              child.textContent = replacementText;
              did = true;
            }
          }
        }
      }
      if (!did) {
        const text = node.textContent ? node.textContent.trim() : "";
        if (text && text.toLowerCase() === target && node.children.length === 0) {
          node.textContent = replacementText;
          did = true;
        }
      }
    });
    if (did) root.dataset.nsRenamed = "1";
    return did;
  }
  function getDirectTextContent(node) {
    let text = "";
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        text += child.textContent || "";
      }
    }
    return text.trim();
  }
  function renameShortFormLabelsOnce(rootEl, effective2) {
    if (!effective2?.enabled || !effective2.__siteId) return false;
    const rule = NAV_LABEL_RULES[effective2.__siteId];
    if (!rule) return false;
    if (rule.entrySelectors?.length) {
      const selector2 = rule.entrySelectors.join(",");
      const nodes2 = new Set(rootEl?.querySelectorAll?.(selector2) || []);
      const parentEntry = rootEl?.closest?.(selector2);
      if (parentEntry) nodes2.add(parentEntry);
      let foundEntry = false;
      nodes2.forEach((entry) => {
        if (!isShortFormNavEntry(entry, rule)) {
          entry.removeAttribute("data-ns-nav-entry");
          return;
        }
        foundEntry = true;
        entry.setAttribute("data-ns-nav-entry", "");
        replaceLabelText(entry, rule.label, rule.replacement);
      });
      return foundEntry;
    }
    const selector = rule.anchorSelectors?.join(",") || "";
    if (!selector) return false;
    const nodes = /* @__PURE__ */ new Set();
    if (rootEl?.matches?.(selector)) nodes.add(rootEl);
    const found = rootEl?.querySelectorAll?.(selector) || [];
    found.forEach((el) => nodes.add(el));
    nodes.forEach((anchor) => {
      if (!anchorMatchesHref(anchor, rule.hrefIncludes)) return;
      replaceLabelText(anchor, rule.label, rule.replacement);
    });
    return nodes.size > 0;
  }
  function setObserverActive(active2) {
    if (!active2) {
      if (linkObserver) {
        linkObserver.disconnect();
        linkObserver = null;
      }
      return;
    }
    if (linkObserver) return;
    linkObserver = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "attributes") {
          if (effective?.__siteId) recheckHiddenCard(m.target, effective.__siteId);
          pendingMutations.push(m.target);
          continue;
        }
        for (const node of m.addedNodes) {
          if (node instanceof HTMLElement) {
            pendingMutations.push(node);
          } else if (node.nodeType === Node.TEXT_NODE && node.parentElement) {
            pendingMutations.push(node.parentElement);
          }
        }
      }
      if (pendingMutations.length > 0) {
        scheduleMutationFlush();
      }
    });
    linkObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["href"]
    });
  }
  function setupClickInterception() {
    window.addEventListener(
      "click",
      (e) => {
        if (!effective?.enabled || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const anchor = e.target?.closest?.("a[href]");
        if (!anchor || anchor.hasAttribute("download") || anchor.target && anchor.target !== "_self") return;
        const raw = anchor.getAttribute("href") || "";
        if (!raw) return;
        if (raw.startsWith("#") || raw.startsWith("javascript:")) return;
        let u;
        try {
          u = new URL(raw, location.origin);
        } catch {
          return;
        }
        const siteId2 = effective.__siteId;
        const targetSite = siteFromHost(u.hostname);
        if (!targetSite || targetSite !== siteId2) return;
        const policy = getPolicyForUrl(siteId2, u.href, u.pathname);
        if (policy.action !== "block") return;
        const decision = shouldBlockRoute(effective, policy, siteId2, u.href);
        if (decision.block) {
          debugLog("click_intercepted", { url: u.href, reason: decision.reason });
          e.preventDefault();
          e.stopImmediatePropagation();
          if (decision.redirectUrl && decision.redirectUrl !== location.href) {
            if (isSafeRedirectTarget(siteId2, decision.redirectUrl)) {
              bumpBlocked2(1, siteId2);
              location.assign(decision.redirectUrl);
              return;
            }
          }
          if (blockGate.shouldCount(u.href)) bumpBlocked2(1, siteId2);
          showBlockedOverlay(siteId2, u.href);
        }
      },
      true
    );
  }
  function showBlockedOverlay(siteId2, interceptedUrl) {
    const label = getSiteConfig(siteId2)?.label || "Short-form";
    showBlockOverlay({
      label,
      note: siteId2 === "tiktok" ? "TikTok's search and profiles still work." : void 0,
      onBack: () => {
        if (interceptedUrl) {
          clearBlockOverlay();
          return;
        }
        const home = getSiteConfig(siteId2)?.home || `${location.origin}/`;
        if (home !== location.href && isSafeRedirectTarget(siteId2, home)) location.replace(home);
        else if (history.length > 1) history.back();
        else location.replace("about:blank");
      },
      onAllowOnce: () => {
        enableBypass(siteId2);
        if (interceptedUrl) location.assign(interceptedUrl);
      },
      onOptions: () => {
        sendRuntimeMessage({ type: "ns.openOptions" });
      }
    });
  }
  async function applyAll() {
    const token = ++navToken;
    const siteId2 = getSiteId();
    if (!siteId2) {
      effective = null;
      setObserverActive(false);
      clearBlockOverlay();
      unhidePage();
      return;
    }
    adsActive = !!settings.enabled && !!settings.hideAds;
    setAdBlocking(adsActive, siteId2, (amount) => bumpBlocked2(amount, siteId2, true));
    if (adsActive) hideLabelledAds([document]);
    if (bypassManager.isActive(siteId2)) {
      effective = { enabled: false, __siteId: siteId2, __bypassed: true };
      setRootFlags(effective);
      setObserverActive(adsActive);
      clearBlockOverlay();
      unhidePage();
      debugLog("bypassed", { siteId: siteId2, remaining: bypassManager.getRemainingMs(siteId2) });
      return;
    }
    const policy = getPolicyForUrl(siteId2, location.href, location.pathname);
    const channelKey = await getChannelKeyWithOptionalWait(settings, siteId2);
    if (token !== navToken) return;
    const siteEnabled = isSiteEnabled(settings, siteId2);
    const baseSettings = { ...settings, enabled: settings.enabled && siteEnabled };
    effective = resolveEffectiveSettings(baseSettings, channelKey);
    effective.__siteId = siteId2;
    setRootFlags(effective);
    renameShortFormLabelsOnce(document, effective);
    if (!effective.enabled) {
      setObserverActive(adsActive);
      clearBlockOverlay();
      unhidePage();
      return;
    }
    const decision = shouldBlockRoute(effective, policy, siteId2, location.href);
    if (decision.block) {
      let redirectUrl = decision.redirectUrl;
      if (!redirectUrl) {
        const site = getSiteConfig(siteId2);
        redirectUrl = site?.home ? new URL(site.home, location.origin).href : `${location.origin}/`;
      }
      if (!isSafeRedirectTarget(siteId2, redirectUrl)) {
        hardHidePage();
        setObserverActive(false);
        countBlockedPage(siteId2);
        debugLog("blocked", { siteId: siteId2, reason: decision.reason, url: location.href });
        showBlockedOverlay(siteId2);
        return;
      }
      if (!blockGate.canRedirect(location.href, redirectUrl)) {
        debugLog("redirect_blocked", { reason: "loop_protection", from: location.href, to: redirectUrl });
        hardHidePage();
        setObserverActive(false);
        showBlockedOverlay(siteId2);
        return;
      }
      hardHidePage();
      setObserverActive(false);
      countBlockedPage(siteId2);
      debugLog("blocked", { siteId: siteId2, reason: decision.reason, url: location.href, redirectTo: redirectUrl });
      if (location.href !== redirectUrl) {
        clearBlockOverlay();
        location.replace(redirectUrl);
      } else {
        showBlockedOverlay(siteId2);
      }
      return;
    }
    clearBlockOverlay();
    unhidePage();
    hideShortFormLinksOnce(document, effective);
    setObserverActive(adsActive || !!effective.hideLinks || !!NAV_LABEL_RULES[effective.__siteId]);
    debugLog("allowed", { siteId: siteId2, reason: decision.reason, url: location.href });
  }
  var labelRenameAttempts = 0;
  var MAX_LABEL_RENAME_ATTEMPTS = 10;
  var LABEL_RENAME_DELAYS = [100, 300, 500, 1e3, 1500, 2e3, 3e3, 4e3, 5e3, 7e3];
  function scheduleDelayedLabelRename() {
    labelRenameAttempts = 0;
    attemptLabelRename();
  }
  function attemptLabelRename() {
    if (labelRenameAttempts >= MAX_LABEL_RENAME_ATTEMPTS) return;
    if (!effective?.enabled) return;
    const delay = LABEL_RENAME_DELAYS[labelRenameAttempts] || 1e3;
    labelRenameAttempts++;
    setTimeout(() => {
      if (!effective?.enabled) return;
      if (!renameShortFormLabelsOnce(document, effective)) attemptLabelRename();
    }, delay);
  }
  function enableBypass(siteId2, durationMs = 10 * 60 * 1e3) {
    bypassManager.enable(siteId2, durationMs);
    blockGate.clearHistory();
    applyAll();
  }
  function disableBypass(siteId2) {
    bypassManager.disable(siteId2);
    applyAll();
  }
  async function start() {
    const siteId2 = getSiteId();
    if (siteId2) {
      const policy = getPolicyForUrl(siteId2, location.href, location.pathname);
      if (policy.action === "block" && !bypassManager.isActive(siteId2)) {
        hardHidePage();
      }
    }
    try {
      settings = await getSettings();
    } catch {
      settings = { ...DEFAULT_SETTINGS };
    }
    sendRuntimeMessage({ type: "ns.getTotals" });
    scheduleRouteCheck = createDebounced(() => applyAll(), ROUTE_DEBOUNCE_MS);
    await applyAll();
    hookSpaNavigation(scheduleRouteCheck);
    watchUrlChanges(scheduleRouteCheck);
    setupClickInterception();
    if (siteId2 === "youtube") {
      scheduleDelayedLabelRename();
    }
    addStorageChangeListener(async (changes, area) => {
      if (area !== "sync") return;
      const changedKeys = Object.keys(changes || {});
      if (!changedKeys.some((key) => SETTINGS_KEYS_THAT_AFFECT_CONTENT.has(key))) return;
      settings = await getSettings();
      scheduleRouteCheck();
    });
    addRuntimeMessageListener((msg, sender, sendResponse) => {
      (async () => {
        if (!sender?.id || sender.id !== getRuntimeId()) return;
        const type = getMessageType(msg, CONTENT_MESSAGE_TYPES);
        if (!type) return;
        if (type === "ns.getChannelKey") {
          sendResponse({ ok: true, channelKey: getCurrentChannelKey(getSiteId()) || null });
          return;
        }
        if (type === "ns.getEffective") {
          if (!effective) await applyAll();
          sendResponse({ ok: true, effective });
          return;
        }
        if (type === "ns.reapply") {
          await applyAll();
          sendResponse({ ok: true });
          return;
        }
        if (type === "ns.enableBypass") {
          const duration = typeof msg.duration === "number" ? msg.duration : 10 * 60 * 1e3;
          enableBypass(getSiteId(), duration);
          sendResponse({ ok: true });
          return;
        }
        if (type === "ns.disableBypass") {
          disableBypass(getSiteId());
          sendResponse({ ok: true });
          return;
        }
        if (type === "ns.getBypassStatus") {
          const siteId3 = getSiteId();
          sendResponse({
            ok: true,
            active: bypassManager.isActive(siteId3),
            remainingMs: bypassManager.getRemainingMs(siteId3)
          });
          return;
        }
      })();
      return true;
    });
  }

  // adapters/chrome/content.js
  start().catch(() => {
    clearBlockOverlay();
    unhidePage();
  });
})();
