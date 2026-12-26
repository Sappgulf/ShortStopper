// Generated from adapters/chrome/content.js by npm run build. Do not edit.
(() => {
  // storage/settings.js
  var SITES = [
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
  var MAX_CHANNELS = 500;
  var MAX_MESSAGE = 120;
  var MAX_SWAPS = 8;
  var MAX_SWAP = 60;
  var LOCKS = ["off", "breathe", "wait", "phrase"];
  var REASONS = ["bored", "habit", "friend", "work"];
  var MAX_KEY_LENGTH = 60;
  var DEFAULT_SETTINGS = {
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
  var TOGGLE_KEYS = Object.keys(DEFAULT_SETTINGS).filter((key) => typeof DEFAULT_SETTINGS[key] === "boolean");
  var VALID_CHANNEL_MODES = /* @__PURE__ */ new Set(["hide", "redirect", "both", "off"]);
  function mergeDefaults(defaults, value) {
    return { ...defaults, ...value || {} };
  }
  var oneOf = (value, allowed, fallback) => allowed.includes(value) ? value : fallback;
  var whole = (value, min, max, fallback) => Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : fallback;
  var clock = (value, fallback) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fallback;
  var isKey = (value) => typeof value === "string" && value.length > 0 && value.length <= MAX_KEY_LENGTH;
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
    return Object.fromEntries(SITES.filter((site) => raw[site.id] && typeof raw[site.id] === "object").map((site) => [site.id, sanitizeSchedule(raw[site.id])]));
  }
  function cleanLink(value) {
    try {
      const url = new URL(String(value).trim());
      return /^https?:$/.test(url.protocol) && url.href.length <= 300 ? url.href : "";
    } catch {
      return "";
    }
  }
  var words = (value, length) => typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, length) : "";
  function sanitizeSwaps(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map((swap) => ({ text: words(swap?.text, MAX_SWAP), link: cleanLink(swap?.link) })).filter((swap) => swap.text).slice(0, MAX_SWAPS);
  }
  var CREATOR = /^(instagram|tiktok):[a-z0-9._]{1,30}$/;
  function sanitizeSettings(raw) {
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
      quickFixes: merged.quickFixes === true,
      // going online takes a clear yes
      lock: oneOf(merged.lock, LOCKS, "off"),
      minutesPerStop: whole(merged.minutesPerStop, 1, 60, DEFAULT_SETTINGS.minutesPerStop),
      channelWhitelist: Array.isArray(merged.channelWhitelist) ? [...new Set(merged.channelWhitelist.filter(isKey))].slice(0, MAX_CHANNELS) : [],
      channelOverrides: overrides,
      creators: Array.isArray(merged.creators) ? [...new Set(merged.creators.filter((key) => CREATOR.test(key)))].slice(0, MAX_CHANNELS) : []
    };
  }
  var PARTS = 6;
  var LISTS = ["channelWhitelist", "channelOverrides", "creators"];
  var partName = (name, n) => n ? `${name}_${n}` : name;
  var SYNC_KEYS = [
    ...Object.keys(DEFAULT_SETTINGS),
    ...LISTS.flatMap((name) => Array.from({ length: PARTS - 1 }, (_, i) => partName(name, i + 1)))
  ];
  function unpackSettings(stored) {
    const whole2 = { ...stored };
    for (const name of LISTS) {
      const parts = Array.from({ length: PARTS }, (_, n) => stored?.[partName(name, n)]).filter(Boolean);
      whole2[name] = name !== "channelOverrides" ? parts.filter(Array.isArray).flat() : Object.assign({}, ...parts.filter((part) => typeof part === "object"));
    }
    return sanitizeSettings(whole2);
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
  var HANDLE = /@[\w.\-\u00b7]{3,30}/;
  function channelKeyFromDom(root, pathname = "/watch") {
    if (!root?.querySelector) return null;
    const owners = pathname.startsWith("/shorts") ? ["ytd-reel-video-renderer[is-active]", "yt-reel-channel-bar-view-model", "ytd-reel-player-header-renderer", "ytm-reel-player-overlay-renderer"] : ["ytd-watch-metadata ytd-video-owner-renderer", "ytd-video-owner-renderer", "ytd-watch-metadata ytd-channel-name", "ytm-slim-owner-renderer"];
    for (const owner of owners) {
      for (const prefix of ["/@", "/channel/"]) {
        const href = root.querySelector(`${owner} a[href^="${prefix}"]`)?.getAttribute("href");
        const key = href && channelKeyFromUrl(`https://www.youtube.com${href}`);
        if (key) return key;
      }
    }
    return null;
  }
  function otherChannelKey(key, root) {
    if (!key || !root?.querySelectorAll) return null;
    for (const script of root.querySelectorAll("script")) {
      const text = script.textContent || "";
      const at = text.indexOf('"channelMetadataRenderer"');
      if (at < 0) continue;
      const id = text.slice(at).match(/"externalId":"(UC[\w-]{22})"/)?.[1];
      const handle = text.slice(at).match(/"vanityChannelUrl":"[^"]*\/(@[^"/]+)"/)?.[1]?.toLowerCase();
      if (id && handle && normalizeKey(id) === normalizeKey(key)) return handle;
      if (id && handle && handle === normalizeKey(key)) return id;
    }
    if (key.startsWith("@")) return null;
    const header = root.querySelector("yt-page-header-view-model, #channel-handle, ytd-c4-tabbed-header-renderer");
    return header?.textContent?.match(HANDLE)?.[0].toLowerCase() || null;
  }

  // runtime/navigation.js
  function hookSpaNavigation(onNav) {
    window.addEventListener("popstate", onNav);
    window.addEventListener("hashchange", onNav, true);
    window.addEventListener("yt-navigate-finish", onNav, true);
    window.addEventListener("yt-page-data-updated", onNav, true);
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
  function createDebounced(fn, delayMs) {
    let timer3 = null;
    return () => {
      if (timer3) clearTimeout(timer3);
      timer3 = setTimeout(() => {
        timer3 = null;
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
  var WATCH_KEY = "ns_watch";
  function createWatch() {
    const read2 = () => {
      try {
        return JSON.parse(sessionStorage.getItem(WATCH_KEY) || "null") || {};
      } catch {
        return {};
      }
    };
    const write2 = (value) => {
      try {
        if (value) sessionStorage.setItem(WATCH_KEY, JSON.stringify(value));
        else sessionStorage.removeItem(WATCH_KEY);
      } catch {
      }
    };
    return {
      start: (siteId2) => write2({ siteId: siteId2, arrived: false }),
      stop: () => write2(null),
      isOn: (siteId2) => read2().siteId === siteId2,
      /**
       * @param {string} siteId
       * @param {boolean} onFeed is this page a feed?
       * @returns {boolean} may it stay open?
       */
      visit(siteId2, onFeed) {
        const now = read2();
        if (now.siteId !== siteId2) return false;
        if (onFeed && !now.arrived) write2({ siteId: siteId2, arrived: true });
        if (!onFeed && now.arrived) write2(null);
        return onFeed;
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

  // runtime/single_video.js
  var KEY = "ns_single";
  function read() {
    try {
      return sessionStorage.getItem(KEY) || "";
    } catch {
      return "";
    }
  }
  function write(id) {
    try {
      if (id) sessionStorage.setItem(KEY, id);
      else sessionStorage.removeItem(KEY);
    } catch {
    }
  }
  function createSingleVideos(takeOne) {
    let asking = { id: "", answer: Promise.resolve(false) };
    return {
      /** A page opened from another site starts fresh. */
      startPage(siteHost) {
        try {
          const from = document.referrer ? new URL(document.referrer).hostname : "";
          const type = performance.getEntriesByType?.("navigation")[0]?.type;
          if (type === "navigate" && from !== siteHost) write("");
        } catch {
        }
      },
      leave: () => write(""),
      /** Would opening this video be moving on from another one? */
      isNext(id) {
        const open = read();
        return !!open && open !== id;
      },
      /**
       * @param {string} id
       * @param {"limit" | "any"} mode
       * @returns {Promise<"open" | "next_video" | "limit">}
       */
      async check(id, mode) {
        const open = read();
        if (open === id) return "open";
        if (open) return "next_video";
        if (mode === "limit") {
          if (asking.id !== id) asking = { id, answer: takeOne().then((res) => !!res?.ok) };
          const { answer } = asking;
          const ok = await answer;
          if (asking.answer === answer) asking = { id: "", answer: Promise.resolve(false) };
          if (!ok) return "limit";
        }
        write(id);
        return "open";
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
  var onThisSite = (pathname) => normalizePath(pathname).replace(/^[/\\]+/, "/");
  function withoutTab(pathname) {
    return onThisSite(pathname).replace(/\/(shorts|reels|reels_tab|clips)(\/.*)?$/i, "");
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
      return { action: "block", reason: "channel_shorts_tab", isFeed: true, convertUrl: withoutTab(pathname) };
    }
    if ((parts[0] === "channel" || parts[0] === "c" || parts[0] === "user") && parts[2] === "shorts") {
      return { action: "block", reason: "channel_shorts_tab", isFeed: true, convertUrl: withoutTab(pathname) };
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
  var IG_NOT_NAMES = /* @__PURE__ */ new Set([...IG_RESERVED, "about", "api", "challenge", "developer", "emails", "graphql", "legal", "notifications", "press", "privacy", "search", "threads", "web", "your_activity"]);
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
      return { action: "block", reason: "profile_reels_tab", isFeed: true, convertUrl: withoutTab(pathname) };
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
      return { action: "block", reason: "profile_reels_tab", isFeed: true, convertUrl: withoutTab(pathname) };
    }
    if (parts[0] === "watch" && parts[1] !== "reels") return { action: "allow", reason: "watch" };
    if (parts[0] === "marketplace") return { action: "allow", reason: "marketplace" };
    if (parts[0] === "groups") return { action: "allow", reason: "groups" };
    if (parts[0] === "events") return { action: "allow", reason: "events" };
    if (parts[0] === "gaming") return { action: "allow", reason: "gaming" };
    return { action: "allow", reason: "non_reels" };
  }
  var TIKTOK_FEEDS = /* @__PURE__ */ new Set(["foryou", "fyp", "following", "friends", "explore", "discover", "trending", "tag", "music", "channel", "live", "topics", "place", "effect", "sticker", "t", "v"]);
  function classifyTikTok(pathname) {
    const parts = splitPath(pathname);
    if (!parts.length) return { action: "block", reason: "home_feed", isFeed: true };
    if (parts[0] === "foryou" || parts[0] === "fyp") {
      return { action: "block", reason: "fyp", isFeed: true };
    }
    if (parts[0]?.startsWith("@") && (parts[1] === "video" || parts[1] === "photo")) {
      return { action: "block", reason: "video", isFeed: false };
    }
    if (parts[0] === "explore" || parts[0] === "discover" || parts[0] === "trending") {
      return { action: "block", reason: "feed", isFeed: true };
    }
    if (parts[0] === "search") return { action: "allow", reason: "search" };
    if (parts[0] === "setting" || parts[0] === "settings") return { action: "allow", reason: "settings" };
    if (parts[0] === "login" || parts[0] === "signup") return { action: "allow", reason: "auth" };
    if (parts[0]?.startsWith("@") && !parts[1]) return { action: "allow", reason: "profile" };
    if (parts[0]?.startsWith("@") && parts[1] === "live") return { action: "allow", reason: "live_stream" };
    if (!parts[0]?.startsWith("@") && !TIKTOK_FEEDS.has(parts[0])) return { action: "allow", reason: "not_a_feed" };
    return { action: "block", reason: "feed", isFeed: true };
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
  function singleIdFor(siteId2, pathname) {
    const parts = splitPath(pathname);
    const named = parts[0]?.startsWith("@") || siteId2 === "instagram" && parts[1] === "reel";
    const [kind, id] = named ? [parts[1], parts[2]] : parts;
    const kinds = { instagram: ["reel"], facebook: ["reel"], tiktok: ["video", "photo"], snapchat: ["spotlight"] };
    return id && kinds[siteId2]?.includes(kind) ? id : null;
  }
  function isPostPage(siteId2, pathname) {
    const parts = splitPath(pathname);
    if (siteId2 === "reddit") return parts.includes("comments");
    if (siteId2 === "x") return parts[1] === "status" || parts[0] === "messages" || parts[0] === "i" && parts[1] !== "lists" && parts[1] !== "communities";
    if (siteId2 === "linkedin") return parts[0] === "posts" || parts[0] === "feed" && parts[1] === "update" || ["messaging", "learning", "video", "events"].includes(parts[0]);
    if (siteId2 === "tumblr") return /^\d{6,}$/.test(parts[1] || "") || ["messages", "settings", "new"].includes(parts[0]);
    if (siteId2 === "twitch") return parts[1] === "clip";
    if (siteId2 === "threads") return parts[1] === "post" || parts[0] === "t";
    return false;
  }
  function classifyRoute(siteId2, url) {
    const policy = classify(siteId2, url);
    if (policy.action !== "block") return policy;
    const singleId = singleIdFor(siteId2, new URL(url).pathname);
    return singleId ? { ...policy, singleId, isFeed: false } : policy;
  }
  function creatorFromUrl(siteId2, url) {
    let parts;
    try {
      parts = splitPath(new URL(url).pathname);
    } catch {
      return null;
    }
    const [name = "", kind] = parts;
    if (siteId2 === "tiktok") return /^@[a-z0-9._]{1,30}$/.test(name) ? `tiktok:${name.slice(1)}` : null;
    if (siteId2 !== "instagram" || IG_NOT_NAMES.has(name) || !/^[a-z0-9._]{1,30}$/.test(name)) return null;
    return !kind || ["reel", "reels", "p", "tagged"].includes(kind) ? `instagram:${name}` : null;
  }
  function classifyVideoTab(siteId2, pathname, search) {
    const parts = splitPath(pathname);
    const isClips = siteId2 === "twitch" && (parts.length === 2 || parts[0] === "directory" && parts.length === 4) && parts.at(-1) === "clips";
    if (siteId2 === "twitch" && parts[1] === "videos" && /[?&]filter=clips\b/.test(search)) return { action: "block", reason: "clips", convertUrl: onThisSite(pathname) };
    if (isClips) return { action: "block", reason: "clips", convertUrl: withoutTab(pathname) };
    if (siteId2 === "tumblr" && parts[0] === "explore" && parts[1] === "video") {
      return { action: "block", reason: "video_tab", convertUrl: "/explore/trending" };
    }
    return null;
  }
  function classify(siteId2, url) {
    let pathname = "/";
    let search = "";
    try {
      ({ pathname, search } = new URL(url));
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
      case "reddit":
      case "x":
      case "linkedin":
      case "threads":
      case "tumblr":
      case "twitch":
        return classifyVideoTab(siteId2, pathname, search) || (isPostPage(siteId2, pathname) ? { action: "allow", reason: "post" } : { action: "allow", reason: "mixed_feed", hidesVideos: true });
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
    return { isShortForm: false, id: null, kind: "" };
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
  var DOMAINS = { x: ["x.com"], threads: ["threads.com", "threads.net"], twitch: ["twitch.tv"] };
  var SHORTFORM_SITES = Object.fromEntries(SITES.map((site) => [site.id, {
    ...site,
    domains: DOMAINS[site.id] || [`${site.id}.com`]
  }]));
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
        const target = new URL(policy.convertUrl, currentUrl);
        redirectUrl = target.origin === new URL(currentUrl).origin ? target.href : null;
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
  var SITE_SETTING_KEYS = Object.fromEntries(SITES.map((site) => [site.id, site.key]));
  var asKeys = (channel) => [].concat(channel || []).map(normalizeKey).filter(Boolean);
  function isWhitelisted(settings2, channel) {
    const list = Array.isArray(settings2.channelWhitelist) ? settings2.channelWhitelist : [];
    const keys = asKeys(channel);
    return list.some((x) => keys.includes(normalizeKey(x)));
  }
  function computeMode(settings2, channel) {
    const keys = asKeys(channel);
    const found = Object.entries(settings2.channelOverrides || {}).find(([key]) => keys.includes(normalizeKey(key)));
    if (found && VALID_CHANNEL_MODES.has(found[1])) return found[1];
    return isWhitelisted(settings2, channel) ? "off" : "both";
  }
  function resolveEffectiveSettings(settings2, channel) {
    const mode = computeMode(settings2, channel);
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
      __channelKey: [].concat(channel || [])[0] || null,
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

  // storage/stats.js
  function todayKey(date = /* @__PURE__ */ new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  var daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5);

  // policy/time_policy.js
  var minutes = (clock3) => Number(clock3.slice(0, 2)) * 60 + Number(clock3.slice(3));
  function isWithinSchedule(schedule, now = /* @__PURE__ */ new Date()) {
    if (!schedule?.on) return true;
    const from = minutes(schedule.from);
    const to = minutes(schedule.to);
    const at = now.getHours() * 60 + now.getMinutes();
    const today = schedule.days.includes(now.getDay());
    const yesterday = schedule.days.includes((now.getDay() + 6) % 7);
    if (from === to) return today;
    if (from < to) return today && at >= from && at < to;
    return today && at >= from || yesterday && at < to;
  }
  function nextScheduleCheck(schedule, now = /* @__PURE__ */ new Date()) {
    if (!schedule?.on) return null;
    const times = [];
    for (const add of [0, 1]) {
      for (const at of [0, minutes(schedule.from), minutes(schedule.to)]) {
        times.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() + add, 0, at).getTime());
      }
    }
    return Math.min(...times.filter((time) => time > now.getTime()));
  }
  var scheduleFor = (settings2, siteId2) => settings2.siteSchedules?.[siteId2] || settings2.schedule;
  var isStrict = (settings2, now = /* @__PURE__ */ new Date()) => !!settings2.strict?.on && isWithinSchedule(settings2.strict, now);
  var isBlockingTime = (settings2, siteId2, now = /* @__PURE__ */ new Date()) => isStrict(settings2, now) || isWithinSchedule(scheduleFor(settings2, siteId2), now);
  function minutesOn({ dailyMinutes, windDown = 0, windDownFrom = "" }, now = /* @__PURE__ */ new Date()) {
    if (!windDown || !windDownFrom) return dailyMinutes;
    const weeks = Math.max(0, Math.floor(daysBetween(windDownFrom, todayKey(now)) / 7));
    return Math.max(0, dailyMinutes - weeks * windDown);
  }
  function takeMinutes(allowance2, minutes2, ms, now = /* @__PURE__ */ new Date()) {
    const date = todayKey(now);
    const before = allowance2?.date === date ? allowance2.usedMs || 0 : 0;
    const usedMs = before + Math.max(0, ms);
    return { leftMs: Math.max(0, minutes2 * 6e4 - usedMs), allowance: { date, usedMs } };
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
      "data-ns-hide-videos": String(!!effective2.__hideVideos),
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

  // platform/i18n.js
  function t(key, values = []) {
    return globalThis.chrome?.i18n?.getMessage(key, values.map(String)) || key;
  }
  var clockTime = (hours, minutes2 = 0) => new Date(2024, 0, 1, hours, minutes2).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  function strictText({ from, to }) {
    if (from === to) return t("strictToday");
    const [hours, minutes2] = to.split(":").map(Number);
    return t("strictUntil", [clockTime(hours, minutes2)]);
  }
  function timeLeft(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1e3));
    if (seconds < 3600) return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    return t("hoursMinutes", [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60)]);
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
      const timer3 = setTimeout(() => done(null), 2e3);
      try {
        chrome.runtime.sendMessage(msg, (response) => {
          clearTimeout(timer3);
          if (chrome.runtime.lastError) {
            done(null);
            return;
          }
          done(response);
        });
      } catch {
        clearTimeout(timer3);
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
  function getLocal(keys) {
    return chrome.storage.local.get(keys);
  }
  function addStorageChangeListener(handler) {
    return chrome.storage.onChanged.addListener(handler);
  }

  // ui/lock.js
  var WAIT_SECONDS = 30;
  var BREATH = { seconds: 10, out: 6 };
  var REASON_TEXT = { bored: "reasonBored", habit: "reasonHabit", friend: "reasonFriend", work: "reasonWork" };
  function askBefore(box, { reason, lock }, { button: button2, onDone }) {
    let stop = () => {
    };
    const next = (why) => {
      if (lock === "off") onDone(why);
      else stop = askLock(box, lock, { button: button2, onDone: () => onDone(why) });
    };
    if (reason) askReason(box, next);
    else next();
    return () => stop();
  }
  function askReason(box, onPick) {
    box.textContent = "";
    const text = document.createElement("p");
    text.className = "ns-lock-text";
    text.id = "ns-reason-text";
    text.textContent = t("reasonAsk");
    const list = document.createElement("div");
    list.className = "ns-reasons";
    list.setAttribute("role", "group");
    list.setAttribute("aria-labelledby", text.id);
    for (const reason of REASONS) {
      const pick = document.createElement("button");
      pick.type = "button";
      pick.className = "ns-block-btn";
      pick.dataset.reason = reason;
      pick.textContent = t(REASON_TEXT[reason]);
      pick.addEventListener("click", () => onPick(reason));
      list.append(pick);
    }
    box.append(text, list);
    list.firstElementChild.focus();
  }
  function askLock(box, lock, { button: button2, onDone }) {
    box.textContent = "";
    const text = document.createElement("p");
    text.className = "ns-lock-text";
    const go = document.createElement("button");
    go.type = "button";
    go.className = "ns-block-btn ns-lock-go";
    go.textContent = button2;
    go.disabled = true;
    go.addEventListener("click", () => {
      if (!go.disabled) onDone();
    });
    if (lock === "phrase") {
      const phrase = t("lockPhrase");
      const same = (value) => value.trim().replace(/\s+/g, " ").replace(/[.!]$/, "").toLowerCase() === phrase.toLowerCase();
      const input = document.createElement("input");
      input.type = "text";
      input.className = "ns-lock-input";
      input.autocomplete = "off";
      text.id = "ns-lock-text";
      text.textContent = t("lockType", [phrase]);
      input.setAttribute("aria-labelledby", text.id);
      input.addEventListener("input", () => {
        go.disabled = !same(input.value);
      });
      input.addEventListener("paste", (event) => event.preventDefault());
      for (const type of ["keydown", "keyup", "keypress"]) {
        input.addEventListener(type, (event) => {
          event.stopPropagation();
          if (type === "keydown" && event.key === "Enter" && !go.disabled) onDone();
        });
      }
      box.append(text, input, go);
      input.focus();
      return () => {
      };
    }
    const breathing = lock === "breathe";
    let left = breathing ? BREATH.seconds : WAIT_SECONDS;
    const circle = document.createElement("div");
    circle.className = "ns-breath";
    circle.setAttribute("aria-hidden", "true");
    const show = () => {
      text.textContent = left <= 0 ? t("lockReady") : breathing ? t(left > BREATH.out ? "breatheIn" : "breatheOut") : t("lockWait", [left]);
      circle.dataset.breath = left > BREATH.out ? "in" : "out";
    };
    box.append(...breathing ? [circle] : [], text, go);
    circle.getBoundingClientRect();
    show();
    const timer3 = setInterval(() => {
      if (document.hidden) return;
      left--;
      show();
      if (left > 0) return;
      clearInterval(timer3);
      go.disabled = false;
      go.focus();
    }, 1e3);
    return () => clearInterval(timer3);
  }

  // ui/overlay.js
  var OVERLAY_ID = "ns-block-overlay";
  var stopLock = () => {
  };
  var fontsAsked = false;
  async function loadFonts() {
    if (fontsAsked) return;
    fontsAsked = true;
    const fonts = await sendRuntimeMessage({ type: "ns.getFonts" });
    if (!Array.isArray(fonts)) return;
    ["ShortStopper Board", "ShortStopper Text"].forEach((family, i) => {
      const bytes = Uint8Array.from(atob(fonts[i]), (letter) => letter.charCodeAt(0));
      document.fonts.add(new FontFace(family, bytes, { weight: "1 1000" }));
    });
  }
  function isBlockOverlayOpen() {
    return !!document.getElementById(OVERLAY_ID);
  }
  function clearBlockOverlay() {
    stopLock();
    document.getElementById(OVERLAY_ID)?.remove();
  }
  function el(tag, id, text = "") {
    const node = document.createElement(tag);
    if (id) node.id = id;
    node.textContent = text;
    return node;
  }
  function button(id, text, onClick, className = "ns-block-btn") {
    const node = el("button", id, text);
    node.type = "button";
    node.className = className;
    node.addEventListener("click", onClick);
    return node;
  }
  function swapRow(swaps) {
    const row = el("div", "ns-block-swap");
    const idea = el("p", "");
    idea.setAttribute("aria-live", "polite");
    let at = Math.floor(Math.random() * swaps.length);
    const show = () => {
      const { text, link } = swaps[at];
      const words2 = el(link ? "a" : "strong", "", text);
      if (link) {
        words2.href = link;
        words2.rel = "noreferrer";
      }
      idea.replaceChildren(el("span", "", t("swapLead")), " ", words2);
    };
    show();
    row.append(idea);
    if (swaps.length > 1) {
      row.append(button("ns-block-another", t("swapAnother"), () => {
        at = (at + 1) % swaps.length;
        show();
      }, "ns-block-link"));
    }
    return row;
  }
  function showBlockOverlay({ title, body, links = [], own, swaps = [], lock = "off", reason = false, allowText = t("blockAllow"), onBack, onAllowOnce, onOptions }) {
    const open = document.getElementById(OVERLAY_ID);
    if (open?.dataset.title === title + body) return;
    clearBlockOverlay();
    const overlay = document.createElement("dialog");
    overlay.id = OVERLAY_ID;
    overlay.dataset.title = title + body;
    overlay.setAttribute("aria-labelledby", "ns-block-title");
    overlay.setAttribute("aria-describedby", "ns-block-body");
    const card = el("div", "ns-block-card");
    const board = el("div", "ns-block-board");
    const heading = el("h2", "ns-block-title", title);
    heading.tabIndex = -1;
    board.append(heading);
    const main = el("div", "ns-block-main");
    if (own?.text || own?.href) {
      const said = el("p", "ns-block-own");
      const words2 = el(own.href ? "a" : "span", "", own.text || new URL(own.href).hostname.replace(/^www\./, ""));
      if (own.href) {
        words2.href = own.href;
        words2.rel = "noreferrer";
      }
      said.append(words2);
      main.append(said);
    }
    main.append(el("p", "ns-block-body", body));
    if (swaps.length) main.append(swapRow(swaps));
    if (links.length) {
      const list = el("nav", "ns-block-links");
      list.setAttribute("aria-label", t("blockInstead"));
      for (const link of links) {
        const a = el("a", "", link.text);
        a.href = link.href;
        list.append(a);
      }
      main.append(list);
    }
    const actions = el("div", "ns-block-actions");
    const step = el("div", "ns-block-lock");
    const allow = button("ns-block-allow", allowText, () => {
      if (lock !== "off" || reason) allow.hidden = true;
      stopLock = askBefore(step, { reason, lock }, { button: allowText, onDone: onAllowOnce });
    });
    if (!onAllowOnce) allow.hidden = true;
    actions.append(
      button("ns-block-back", t("blockBack"), onBack, "ns-block-btn ns-block-primary"),
      allow,
      button("ns-block-options", t("blockSettings"), onOptions)
    );
    main.append(actions, step);
    card.append(board, main);
    overlay.append(card);
    overlay.addEventListener("cancel", (event) => {
      event.preventDefault();
      onBack();
    });
    document.documentElement.append(overlay);
    overlay.showModal();
    heading.focus();
    loadFonts();
  }

  // platform/messages.js
  var CONTENT_MESSAGE_TYPES = /* @__PURE__ */ new Set(["ns.getChannelKey", "ns.getState", "ns.disableBypass", "ns.openFeed"]);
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
    return unpackSettings(await getSync(SYNC_KEYS));
  }

  // runtime/creator.js
  var KEY2 = "ns_creator";
  var reelId = (url) => {
    try {
      return new URL(url).pathname.match(/\/(?:reel|reels|p)\/([\w-]+)/)?.[1] || "";
    } catch {
      return "";
    }
  };
  function rememberCreator(siteId2, url) {
    const key = siteId2 === "instagram" && creatorFromUrl(siteId2, url);
    const id = key && reelId(url);
    if (!id) return;
    try {
      sessionStorage.setItem(KEY2, JSON.stringify({ id, key }));
    } catch {
    }
  }
  function findCreator(siteId2, url, root = document) {
    const key = creatorFromUrl(siteId2, url);
    if (key || siteId2 !== "instagram") return key;
    const id = reelId(url);
    if (!id) return null;
    try {
      const kept = JSON.parse(sessionStorage.getItem(KEY2) || "null");
      if (kept?.id === id && typeof kept.key === "string") return kept.key;
    } catch {
    }
    const own = root.querySelector('meta[property="og:url"]')?.getAttribute("content") || "";
    return reelId(own) === id ? creatorFromUrl(siteId2, own) : null;
  }

  // runtime/youtube_extras.js
  var TRIES = 20;
  var timer = 0;
  function autoplayIsOff() {
    const button2 = document.querySelector(".ytp-autonav-toggle-button, .ytm-autonav-toggle-button-container [aria-pressed], button.ytm-autonav-toggle-button-container");
    if (!button2) return false;
    if (button2.getAttribute("aria-checked") === "true" || button2.getAttribute("aria-pressed") === "true") button2.click();
    return true;
  }
  function setYouTubeExtras({ home, end, autoplay }) {
    setRootMarks({ "data-ns-yt-home": home ? "true" : null, "data-ns-yt-end": end ? "true" : null });
    clearInterval(timer);
    if (!autoplay || location.pathname !== "/watch") return;
    let tries = 0;
    timer = setInterval(() => {
      if (autoplayIsOff() || ++tries >= TRIES) clearInterval(timer);
    }, 1e3);
  }

  // policy/fixes.js
  var NO_FIXES = { hide: {}, block: {} };
  var MAX_PER_SITE = 40;
  var SELECTOR = /^[\w\-\s.#:[\]="'*^$|~>+,()/@]{2,200}$/;
  var PATH = /^\/[\w@\-./]{2,80}$/;
  function parseFixes(raw) {
    const read2 = (lists, allowed) => Object.fromEntries(SITES.flatMap(({ id }) => {
      const list = Array.isArray(lists?.[id]) ? lists[id].filter((item) => typeof item === "string" && allowed.test(item)).slice(0, MAX_PER_SITE) : [];
      return list.length ? [[id, list]] : [];
    }));
    if (raw?.version !== 1) return { hide: {}, block: {} };
    return { hide: read2(raw.hide, SELECTOR), block: read2(raw.block, PATH) };
  }
  function isBlockedByFix(fixes2, siteId2, pathname) {
    const path = String(pathname).toLowerCase();
    return (fixes2.block[siteId2] || []).some((start2) => {
      const want = start2.toLowerCase().replace(/\/$/, "");
      return path === want || path.startsWith(`${want}/`);
    });
  }
  function markFixed(root, fixes2, siteId2) {
    for (const selector of fixes2.hide[siteId2] || []) {
      try {
        const found = [...root.querySelectorAll(selector)];
        if (root instanceof Element && root.matches(selector)) found.push(root);
        for (const el2 of found) if (!el2.matches("html, body, main, #ns-block-overlay") && !el2.querySelector("main")) el2.setAttribute("data-ns-fixed", "");
      } catch {
      }
    }
  }

  // ui/notice.js
  var NOTICE_ID = "ns-notice";
  var timer2 = 0;
  function clearNotice() {
    clearTimeout(timer2);
    document.getElementById(NOTICE_ID)?.remove();
  }
  function showNotice(text) {
    clearNotice();
    const box = document.createElement("div");
    box.id = NOTICE_ID;
    box.setAttribute("role", "status");
    box.setAttribute("popover", "manual");
    document.documentElement.append(box);
    box.showPopover?.();
    box.textContent = text;
    timer2 = setTimeout(clearNotice, 12e3);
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
  function seenText(el2) {
    if (!el2.children.length) return el2.textContent || "";
    if ((el2.textContent || "").length > 200) return "";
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
    visit(el2, 0);
    return parts.map((part, at) => ({ ...part, at })).sort((a, b) => a.order - b.order || a.at - b.at).map((part) => part.text).join("");
  }
  function labelTexts(el2) {
    const texts = [el2.getAttribute("aria-label"), seenText(el2)];
    const named = [el2, ...el2.querySelectorAll("[aria-labelledby]")].flatMap((node) => (node.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean));
    for (const id of named) texts.push(document.getElementById(id)?.textContent);
    for (const use of el2.querySelectorAll("svg use")) {
      const ref = use.getAttribute("href") || use.getAttribute("xlink:href") || "";
      if (ref.startsWith("#")) texts.push(document.getElementById(ref.slice(1))?.textContent);
    }
    return texts;
  }
  function isAdCard(card, rule) {
    const body = rule.before ? card.querySelector(rule.before) : null;
    for (const el2 of card.querySelectorAll(rule.labels)) {
      if (body && !(el2.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
      if (rule.ignore && el2.closest(rule.ignore)) continue;
      if (labelTexts(el2).some(isAdLabel)) return true;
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
    for (const el2 of labels.length ? labels : player.querySelectorAll(".video-ads *, .ytp-ad-module *")) {
      const match = !el2.children.length && el2.textContent.match(/^\D*(\d{1,2}):(\d{2})\D*$/);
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
      "ytm-video-with-context-renderer,ytm-compact-video-renderer,ytm-rich-item-renderer",
      // phones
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
        "ytm-pivot-bar-item-renderer",
        // the bottom bar on phones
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
  var SETTINGS_KEYS_THAT_AFFECT_CONTENT = new Set(SYNC_KEYS);
  var CHANNEL_WAIT_MS = 2500;
  var NOTICE_MS = 6e4;
  var pausedUntil = 0;
  var wakeTimer = 0;
  var wakeAt = Infinity;
  var watch = createWatch();
  var allowance = null;
  var clock2 = 0;
  var lastTick = 0;
  var unsentMs = 0;
  var wasPaused = false;
  var noticeFor = 0;
  var fixes = NO_FIXES;
  var singleVideos = createSingleVideos(() => sendRuntimeMessage({ type: "ns.useSingle" }));
  function getSiteId() {
    return siteFromHost(location.hostname);
  }
  function getChannelKeys(siteId2) {
    if (siteId2 !== "youtube") return [];
    const urlKey = channelKeyFromUrl(location.href);
    if (urlKey) {
      const other = otherChannelKey(urlKey, document);
      return (other?.startsWith("@") ? [other, urlKey] : [urlKey, other]).filter(Boolean);
    }
    if (!shouldAttemptDomChannelKey(location.pathname)) return [];
    const key = channelKeyFromDom(document, location.pathname);
    return key ? [key] : [];
  }
  function needsChannel(settings2, siteId2) {
    return siteId2 === "youtube" && (settings2.channelWhitelist.length > 0 || Object.keys(settings2.channelOverrides).length > 0);
  }
  async function waitForChannelKeys(settings2, siteId2) {
    let keys = getChannelKeys(siteId2);
    if (!needsChannel(settings2, siteId2) || !shouldAttemptDomChannelKey(location.pathname)) return keys;
    const url = location.href;
    const until = Date.now() + (location.pathname.startsWith("/shorts") ? CHANNEL_WAIT_MS : 120);
    while (!keys.length && Date.now() < until && location.href === url) {
      await new Promise((r) => setTimeout(r, 60));
      keys = getChannelKeys(siteId2);
    }
    return keys;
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
    let policy = resolveRoutePolicy(siteId2, url, pathname);
    if (policy.action !== "block" && isBlockedByFix(fixes, siteId2, pathname)) policy = { action: "block", reason: "quick_fix", isFeed: true };
    routeCache.set(url, policy);
    return policy;
  }
  var isAllowedCreator = (siteId2, url) => settings.creators.length > 0 && settings.creators.includes(findCreator(siteId2, url));
  async function onAllowedCreator(siteId2, policy) {
    const url = location.href;
    if (isAllowedCreator(siteId2, url)) return true;
    if (siteId2 !== "instagram" || !policy.singleId || findCreator(siteId2, url) || !settings.creators.some((key) => key.startsWith("instagram:"))) return false;
    const until = Date.now() + CHANNEL_WAIT_MS;
    while (Date.now() < until && location.href === url && !findCreator(siteId2, url)) await new Promise((r) => setTimeout(r, 60));
    return location.href === url && isAllowedCreator(siteId2, url);
  }
  var isBlockedLink = (siteId2, u) => getPolicyForUrl(siteId2, u.href, u.pathname).action === "block" && !isAllowedCreator(siteId2, u.href);
  function processMutationBatch() {
    if (!pendingMutations.length) return;
    if (adsActive) {
      hideLabelledAds(new Set(pendingMutations));
    }
    if (!effective?.enabled) {
      pendingMutations.length = 0;
      return;
    }
    for (const node of pendingMutations) markFixed(node, fixes, effective.__siteId);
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
        return siteFromHost(u.hostname) === siteId2 && isBlockedLink(siteId2, u);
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
    const inMessages = settings.singleVideos !== "off" && /^\/(direct|messages)\b/.test(location.pathname);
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
      if (!isBlockedLink(siteId2, u) || inMessages && policy.singleId) return;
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
    for (const el2 of [entry, ...entry.querySelectorAll("*")]) {
      const labels = [el2.getAttribute("title"), el2.getAttribute("aria-label"), getDirectTextContent(el2)];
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
    found.forEach((el2) => nodes.add(el2));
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
        const clicked = e.target?.closest?.("a[href]");
        if (clicked) rememberCreator(getSiteId(), clicked.href);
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
        if (policy.action !== "block" || isAllowedCreator(siteId2, u.href)) return;
        const decision = shouldBlockRoute(effective, policy, siteId2, u.href);
        const mayOpen = policy.singleId && settings.singleVideos !== "off" && !singleVideos.isNext(policy.singleId);
        if (decision.block && !mayOpen) {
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
          showBlockedOverlay(siteId2, { url: u.href });
        }
      },
      true
    );
  }
  var FEED_PATHS = {
    youtube: "/shorts",
    instagram: "/reels/",
    facebook: "/reel/",
    tiktok: "/foryou",
    snapchat: "/spotlight",
    pinterest: "/watch/",
    twitch: "/directory/all"
  };
  var isFeedPage = (policy) => policy.action === "block" || !!policy.hidesVideos;
  var minutesLeft = () => Math.max(0, takeMinutes(allowance, minutesOn(settings), 0).leftMs - unsentMs);
  function runClock() {
    if (clock2) return;
    lastTick = Date.now();
    clock2 = setInterval(() => {
      const now = Date.now();
      if (!document.hidden) unsentMs += Math.min(now - lastTick, 2e3);
      lastTick = now;
      announce(minutesLeft(), 1);
      if (minutesLeft() <= 0) {
        sendMinutes();
        watch.stop();
        applyAll();
      } else if (unsentMs >= 5e3) sendMinutes();
    }, 1e3);
  }
  function announce(leftMs, end) {
    if (leftMs > NOTICE_MS || leftMs <= 0) {
      if (noticeFor === end) noticeFor = 0;
      return;
    }
    if (noticeFor === end || document.hidden) return;
    noticeFor = end;
    if (leftMs > NOTICE_MS - 5e3) showNotice(t("noticeMinute"));
  }
  function stopClock() {
    clearInterval(clock2);
    clock2 = 0;
    sendMinutes();
  }
  function sendMinutes() {
    const ms = unsentMs;
    if (!ms) return;
    allowance = takeMinutes(allowance, minutesOn(settings), ms).allowance;
    unsentMs = 0;
    sendRuntimeMessage({ type: "ns.useMinutes", ms });
  }
  function openFeedOnMinutes(siteId2, url) {
    watch.start(siteId2);
    blockGate.clearHistory();
    if (url) location.assign(url);
    else applyAll();
  }
  var INSTEAD = {
    youtube: [["goSubscriptions", "/feed/subscriptions"], ["goPlaylists", "/feed/playlists"]],
    instagram: [["goMessages", "/direct/inbox/"], ["goHome", "/"]],
    facebook: [["goGroups", "/groups/feed/"], ["goFriends", "/friends"]],
    tiktok: [["goSearch", "/search"], ["goMessages", "/messages"]],
    snapchat: [["goHome", "/"]],
    pinterest: [["goHome", "/"]]
  };
  function showBlockedOverlay(siteId2, { url, reason } = {}) {
    const label = getSiteConfig(siteId2)?.label || "";
    const strict = isStrict(settings);
    const minutes2 = minutesOn(settings);
    const timed = minutes2 > 0 && !strict;
    const left = timed ? minutesLeft() : 0;
    const spent = timed && left <= 0;
    const [title, body] = reason === "next_video" ? [t("blockNextTitle"), t("blockNextBody")] : reason === "limit" ? [t("blockLimitTitle"), t("blockLimitBody", [settings.singleLimit])] : spent ? [t("blockSpentTitle", [minutes2]), t("blockSpentBody")] : strict ? [t("blockTitle", [label]), strictText(settings.strict)] : [t("blockTitle", [label]), t(siteId2 === "tiktok" ? "blockBodyTikTok" : "blockBody")];
    showBlockOverlay({
      title,
      body,
      own: { text: settings.blockMessage, href: settings.blockLink },
      swaps: settings.swaps,
      // Today's minutes were agreed on beforehand, so the focus lock leaves them alone. A breath is always fine.
      lock: timed && settings.lock !== "breathe" ? "off" : settings.lock,
      reason: settings.askReason,
      allowText: timed ? t("blockUseMinutes", [timeLeft(left)]) : t("blockAllow"),
      links: (INSTEAD[siteId2] || []).map(([key, path]) => ({ text: t(key), href: path })),
      onBack: () => {
        if (url) {
          clearBlockOverlay();
          return;
        }
        if (reason === "next_video" && history.length > 1) {
          history.back();
          return;
        }
        const home = `${location.origin}/`;
        if (home !== location.href && isSafeRedirectTarget(siteId2, home)) location.replace(home);
        else if (history.length > 1) history.back();
        else location.replace("about:blank");
      },
      onAllowOnce: spent || strict ? null : (why) => {
        if (timed) {
          if (why) sendRuntimeMessage({ type: "ns.noteAllowed", reason: why, planned: true });
          openFeedOnMinutes(siteId2, url);
          return;
        }
        sendRuntimeMessage({ type: "ns.noteAllowed", reason: why });
        enableBypass(siteId2);
        if (url) location.assign(url);
      },
      onOptions: () => {
        sendRuntimeMessage({ type: "ns.openOptions" });
      }
    });
  }
  function scheduleWake(siteId2) {
    const now = Date.now();
    const bypassLeft = bypassManager.getRemainingMs(siteId2);
    const bypassEnd = bypassLeft ? now + bypassLeft : 0;
    const times = [
      pausedUntil,
      pausedUntil - NOTICE_MS,
      bypassEnd,
      bypassEnd - NOTICE_MS,
      nextScheduleCheck(scheduleFor(settings, siteId2)) || 0,
      nextScheduleCheck(settings.strict) || 0
    ].filter((time) => time > now);
    clearTimeout(wakeTimer);
    wakeAt = times.length ? Math.min(...times) : Infinity;
    if (wakeAt < Infinity) wakeTimer = setTimeout(applyAll, wakeAt - now + 50);
  }
  function standDown(siteId2, reason) {
    effective = { enabled: false, __siteId: siteId2, __reason: reason };
    setRootFlags(effective);
    if (reason !== "paused" && reason !== "bypass" && reason !== "minutes") clearNotice();
    setObserverActive(adsActive);
    clearBlockOverlay();
    unhidePage();
    debugLog("standing_down", { siteId: siteId2, reason });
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
    scheduleWake(siteId2);
    const strict = settings.enabled && isStrict(settings);
    const paused = !strict && pausedUntil > Date.now();
    adsActive = !paused && !!settings.enabled && !!settings.hideAds;
    setAdBlocking(adsActive, siteId2, (amount) => bumpBlocked2(amount, siteId2, true));
    if (adsActive) hideLabelledAds([document]);
    if (wasPaused && !paused) sendRuntimeMessage({ type: "ns.getTotals" });
    wasPaused = paused;
    if (siteId2 === "youtube") {
      const on = settings.enabled && !paused && isBlockingTime(settings, siteId2);
      setYouTubeExtras({ home: on && settings.hideYtHome, end: on && settings.hideYtEnd, autoplay: on && settings.stopYtAutoplay });
    }
    const watching = settings.enabled && !strict && minutesOn(settings) > 0 && watch.isOn(siteId2);
    if (!watching) stopClock();
    const policy = getPolicyForUrl(siteId2, location.href, location.pathname);
    const bypassLeft = strict ? 0 : bypassManager.getRemainingMs(siteId2);
    if (paused || bypassLeft) {
      const left = paused ? pausedUntil - Date.now() : bypassLeft;
      if (isFeedPage(policy)) announce(left, Math.round((Date.now() + left) / 1e3));
      return standDown(siteId2, paused ? "paused" : "bypass");
    }
    if (!isBlockingTime(settings, siteId2)) return standDown(siteId2, "schedule");
    if (watching) {
      if (minutesLeft() > 0 && watch.visit(siteId2, isFeedPage(policy))) {
        runClock();
        return standDown(siteId2, "minutes");
      }
      stopClock();
    }
    if (policy.action !== "block") singleVideos.leave();
    if (settings.enabled && await onAllowedCreator(siteId2, policy)) return token === navToken ? standDown(siteId2, "creator") : void 0;
    if (token !== navToken) return;
    const channelKeys = await waitForChannelKeys(settings, siteId2);
    if (token !== navToken) return;
    const siteEnabled = isSiteEnabled(settings, siteId2);
    const baseSettings = { ...settings, enabled: settings.enabled && siteEnabled };
    effective = resolveEffectiveSettings(baseSettings, channelKeys);
    effective.__siteId = siteId2;
    effective.__hideVideos = effective.enabled && !!policy.hidesVideos;
    setRootFlags(effective);
    clearNotice();
    renameShortFormLabelsOnce(document, effective);
    if (!effective.enabled) {
      setObserverActive(adsActive);
      clearBlockOverlay();
      unhidePage();
      return;
    }
    const decision = shouldBlockRoute(effective, policy, siteId2, location.href);
    let single = "";
    if (decision.block && policy.singleId && settings.singleVideos !== "off") {
      single = await singleVideos.check(policy.singleId, settings.singleVideos);
      if (token !== navToken) return;
      if (single !== "open") {
        hardHidePage();
        setObserverActive(false);
        countBlockedPage(siteId2);
        showBlockedOverlay(siteId2, { reason: single });
        return;
      }
    }
    if (decision.block && single !== "open") {
      if (!decision.redirectUrl && (minutesOn(settings) > 0 || settings.blockMessage || settings.blockLink || settings.swaps.length)) {
        hardHidePage();
        setObserverActive(false);
        countBlockedPage(siteId2);
        showBlockedOverlay(siteId2);
        return;
      }
      let redirectUrl = decision.redirectUrl;
      if (!redirectUrl) {
        redirectUrl = `${location.origin}/`;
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
    markFixed(document, fixes, siteId2);
    setObserverActive(adsActive || !!fixes.hide[siteId2] || !!effective.hideLinks && siteId2 in SITE_LINK_SELECTORS || siteId2 in NAV_LABEL_RULES);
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
  function useFixes(stored) {
    fixes = settings.quickFixes && stored ? parseFixes(stored) : NO_FIXES;
    routeCache.clear();
    for (const el2 of document.querySelectorAll("[data-ns-fixed]")) el2.removeAttribute("data-ns-fixed");
  }
  async function start() {
    const siteId2 = getSiteId();
    if (siteId2) {
      singleVideos.startPage(location.hostname);
      const policy = getPolicyForUrl(siteId2, location.href, location.pathname);
      if (policy.action === "block" && !bypassManager.isActive(siteId2)) {
        hardHidePage();
      }
    }
    try {
      settings = await getSettings();
      const local = await getLocal(["pausedUntil", "allowance", "fixes"]);
      pausedUntil = Number(local?.pausedUntil) || 0;
      allowance = local?.allowance || null;
      useFixes(local?.fixes);
    } catch {
      settings = { ...DEFAULT_SETTINGS };
    }
    sendRuntimeMessage({ type: "ns.getTotals" });
    scheduleRouteCheck = createDebounced(() => applyAll(), ROUTE_DEBOUNCE_MS);
    await applyAll();
    hookSpaNavigation(scheduleRouteCheck);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && Date.now() >= wakeAt) applyAll();
      if (document.hidden) sendMinutes();
    });
    window.addEventListener("pagehide", sendMinutes);
    setupClickInterception();
    if (siteId2 === "youtube") {
      scheduleDelayedLabelRename();
    }
    addStorageChangeListener(async (changes, area) => {
      if (area === "local" && changes?.allowance) allowance = changes.allowance.newValue || null;
      if (area === "local" && changes?.pausedUntil) {
        pausedUntil = Number(changes.pausedUntil.newValue) || 0;
        scheduleRouteCheck();
      }
      if (area === "local" && changes?.fixes) {
        useFixes(changes.fixes.newValue);
        scheduleRouteCheck();
      }
      if (area !== "sync") return;
      const changedKeys = Object.keys(changes || {});
      if (!changedKeys.some((key) => SETTINGS_KEYS_THAT_AFFECT_CONTENT.has(key))) return;
      settings = await getSettings();
      if (changes.quickFixes) useFixes((await getLocal("fixes"))?.fixes);
      scheduleRouteCheck();
    });
    addRuntimeMessageListener((msg, sender, sendResponse) => {
      (async () => {
        if (!sender?.id || sender.id !== getRuntimeId()) return;
        const type = getMessageType(msg, CONTENT_MESSAGE_TYPES);
        if (!type) return;
        if (type === "ns.getChannelKey") {
          const siteId3 = getSiteId();
          const creator = findCreator(siteId3, location.href);
          sendResponse({ ok: true, channelKeys: creator ? [creator] : getChannelKeys(siteId3) });
          return;
        }
        if (type === "ns.getState") {
          sendResponse({ ok: true, bypassMs: bypassManager.getRemainingMs(getSiteId()), watching: !!clock2 });
          return;
        }
        if (type === "ns.openFeed") {
          const siteId3 = getSiteId();
          if (isStrict(settings) || minutesLeft() <= 0) return sendResponse({ ok: false });
          const here = isFeedPage(getPolicyForUrl(siteId3, location.href, location.pathname));
          sendResponse({ ok: true });
          openFeedOnMinutes(siteId3, here ? "" : `${location.origin}${FEED_PATHS[siteId3] || "/"}`);
          return;
        }
        if (type === "ns.disableBypass") {
          watch.stop();
          disableBypass(getSiteId());
          sendResponse({ ok: true });
        }
      })();
      return true;
    });
  }

  // adapters/chrome/content.js
  if (!globalThis.shortStopperRuns) {
    globalThis.shortStopperRuns = true;
    start().catch(() => {
      clearBlockOverlay();
      unhidePage();
    });
  }
})();
