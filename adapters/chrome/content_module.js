import { DEFAULT_SETTINGS, SYNC_KEYS } from "../../storage/settings.js";
import { channelKeyFromDom, channelKeyFromUrl, otherChannelKey, shouldAttemptDomChannelKey } from "../../runtime/channel.js";
import { createDebounced, hookSpaNavigation } from "../../runtime/navigation.js";
import { createRouteCache } from "../../runtime/route_cache.js";
import { createBlockGate, createBypassManager, createWatch } from "../../runtime/session_state.js";
import { createSingleVideos } from "../../runtime/single_video.js";
import { debugLog } from "../../runtime/debug.js";
import { resolveRoutePolicy, shouldBlockRoute, isSafeRedirectTarget } from "../../policy/decision.js";
import { getSiteConfig, siteFromHost } from "../../policy/shortform.js";
import { isSiteEnabled, resolveEffectiveSettings } from "../../policy/settings_policy.js";
import { isBlockingTime, isStrict, minutesOn, nextScheduleCheck, scheduleFor, takeMinutes } from "../../policy/time_policy.js";
import { hardHidePage, unhidePage } from "../../ui/page_visibility.js";
import { clearBlockOverlay, isBlockOverlayOpen, showBlockOverlay } from "../../ui/overlay.js";
import { setRootFlags } from "../../ui/root_flags.js";
import {
  addRuntimeMessageListener,
  addStorageChangeListener,
  getLocal,
  getRuntimeId,
  sendRuntimeMessage
} from "../../platform/chrome.js";
import { CONTENT_MESSAGE_TYPES, getMessageType } from "../../platform/messages.js";
import { strictText, t, timeLeft } from "../../platform/i18n.js";
import { getSettings } from "./storage.js";
import { findCreator, rememberCreator } from "../../runtime/creator.js";
import { setYouTubeExtras } from "../../runtime/youtube_extras.js";
import { NO_FIXES, isBlockedByFix, markFixed, parseFixes } from "../../policy/fixes.js";
import { clearNotice, showNotice } from "../../ui/notice.js";
import { hideLabelledAds, setAdBlocking } from "../../runtime/ad_blocker.js";

// ============================================================================
// CONSTANTS
// ============================================================================

const SITE_LINK_SELECTORS = {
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
    'a[href*="tiktok.com/@"]' // Catches user profiles too, but policy check will sort it out
  ]
};

const SITE_CARD_SELECTORS = {
  // Checked in order: the outer card first, so no empty box is left behind.
  youtube: [
    "ytd-rich-item-renderer,ytd-video-renderer,ytd-grid-video-renderer,ytd-compact-video-renderer",
    "ytm-video-with-context-renderer,ytm-compact-video-renderer,ytm-rich-item-renderer", // phones
    "ytm-shorts-lockup-view-model-v2,ytm-shorts-lockup-view-model,yt-lockup-view-model"
  ],
  instagram: ["article,div[role='presentation']"],
  facebook: ["div[role='article']"]
};

const SHORTS_LABEL_REPLACEMENT = "Slop";
const NAV_LABEL_RULES = {
  youtube: {
    label: "Shorts",
    replacement: SHORTS_LABEL_REPLACEMENT,
    entrySelectors: [
      "ytd-guide-entry-renderer",
      "ytd-mini-guide-entry-renderer",
      "ytm-pivot-bar-item-renderer", // the bottom bar on phones
      "yt-chip-cloud-chip-renderer" // the "Shorts" filter above search results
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

const ROUTE_DEBOUNCE_MS = 90;
const BLOCK_REPEAT_MS = 900;
const MUTATION_BATCH_MS = 50;

// ============================================================================
// STATE
// ============================================================================

const blockGate = createBlockGate(BLOCK_REPEAT_MS);
const bypassManager = createBypassManager();
const routeCache = createRouteCache({ ttlMs: 1500, maxEntries: 48 });

let settings = { ...DEFAULT_SETTINGS };
let effective = null;
let navToken = 0;
let linkObserver = null;
let scheduleRouteCheck = null;
let pendingMutations = [];
let adsActive = false;
let mutationFlushTimer = null;
const SETTINGS_KEYS_THAT_AFFECT_CONTENT = new Set(SYNC_KEYS);
// How long to wait for YouTube to say whose Short this is.
const CHANNEL_WAIT_MS = 2500;
// The notice comes this long before a feed closes.
const NOTICE_MS = 60_000;
let pausedUntil = 0;
let wakeTimer = 0;
let wakeAt = Infinity;
const watch = createWatch();
let allowance = null; // today's minutes used, as the worker last wrote them
let clock = 0;
let lastTick = 0;
let unsentMs = 0;
let wasPaused = false;
let noticeFor = 0; // the end that has been announced
/** @type {import("../../policy/fixes.js").Fixes} */
let fixes = NO_FIXES;
const singleVideos = createSingleVideos(() => sendRuntimeMessage({ type: "ns.useSingle" }));

// ============================================================================
// HELPERS
// ============================================================================

function getSiteId() {
  return siteFromHost(location.hostname);
}

/** The current channel's names: the one to show first, then any other. */
function getChannelKeys(siteId) {
  if (siteId !== "youtube") return [];
  const urlKey = channelKeyFromUrl(location.href);
  if (urlKey) {
    const other = otherChannelKey(urlKey, document);
    // A handle is what people recognize, and what the player links to.
    return (other?.startsWith("@") ? [other, urlKey] : [urlKey, other]).filter(Boolean);
  }
  if (!shouldAttemptDomChannelKey(location.pathname)) return [];
  const key = channelKeyFromDom(document, location.pathname);
  return key ? [key] : [];
}

function needsChannel(settings, siteId) {
  return siteId === "youtube" &&
    (settings.channelWhitelist.length > 0 || Object.keys(settings.channelOverrides).length > 0);
}

async function waitForChannelKeys(settings, siteId) {
  let keys = getChannelKeys(siteId);
  if (!needsChannel(settings, siteId) || !shouldAttemptDomChannelKey(location.pathname)) return keys;
  // A Short is about to be blocked, so it's worth waiting to learn whose it is.
  const url = location.href;
  const until = Date.now() + (location.pathname.startsWith("/shorts") ? CHANNEL_WAIT_MS : 120);
  while (!keys.length && Date.now() < until && location.href === url) {
    await new Promise((r) => setTimeout(r, 60));
    keys = getChannelKeys(siteId);
  }
  return keys;
}

function bumpBlocked(amount, siteId, isAd = false) {
  sendRuntimeMessage({ type: "ns.bumpBlocked", amount, sourceKey: `site:${siteId}`, isAd });
}

// Loading the same covered page again is not a second short video.
let reloadedUrl = performance.getEntriesByType?.("navigation")[0]?.type === "reload" ? location.href : "";

/**
 * Count one short video or feed that was opened and stopped. A page that is
 * already covered counts once, however often the site changes its address.
 */
function countBlockedPage(siteId) {
  const repeat = location.href === reloadedUrl || isBlockOverlayOpen() || !blockGate.shouldCount(location.href);
  reloadedUrl = "";
  if (!repeat) bumpBlocked(1, siteId);
}

function getPolicyForUrl(siteId, url, pathname) {
  const cached = routeCache.get(url);
  if (cached) return cached;
  let policy = resolveRoutePolicy(siteId, url, pathname);
  if (policy.action !== "block" && isBlockedByFix(fixes, siteId, pathname)) policy = { action: "block", reason: "quick_fix", isFeed: true };
  routeCache.set(url, policy);
  return policy;
}

const isAllowedCreator = (siteId, url) => settings.creators.length > 0 && settings.creators.includes(findCreator(siteId, url));

/** Is this the page or the video of someone whose videos may open? */
async function onAllowedCreator(siteId, policy) {
  const url = location.href;
  if (isAllowedCreator(siteId, url)) return true;
  // Only a reel without a name in its address is worth waiting for.
  if (siteId !== "instagram" || !policy.singleId || findCreator(siteId, url) || !settings.creators.some((key) => key.startsWith("instagram:"))) return false;
  const until = Date.now() + CHANNEL_WAIT_MS;
  while (Date.now() < until && location.href === url && !findCreator(siteId, url)) await new Promise((r) => setTimeout(r, 60));
  return location.href === url && isAllowedCreator(siteId, url);
}

/** A link that leads to a blocked page, and not to somebody whose videos may open. */
const isBlockedLink = (siteId, u) => getPolicyForUrl(siteId, u.href, u.pathname).action === "block" && !isAllowedCreator(siteId, u.href);

// ============================================================================
// LINK HIDING (Batched)
// ============================================================================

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

  if (!canHideLinks && !canRename) { // the fixes above were all there was to do
    pendingMutations.length = 0;
    return;
  }

  // Dedupe nodes
  const nodes = new Set();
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

/** The smallest box around a link that holds only that one post. */
function cardFor(a, cardSelectors) {
  for (const selector of cardSelectors) {
    const card = a.closest(selector);
    if (!card) continue;
    const posts = new Set();
    for (const link of card.querySelectorAll('a[href*="/reel/"], a[href*="/p/"]')) {
      posts.add((link.getAttribute("href") || "").match(/\/(?:reel|p)\/([^/?#]+)/)?.[1]);
    }
    return posts.size > 1 ? a : card;
  }
  return a;
}

/**
 * Sites reuse a card for the next page's content by changing its links, so a
 * hidden card comes back once none of its links is blocked. Some sites take an
 * address away and put the same one back, which says nothing about the card.
 */
function recheckHiddenCard(a, siteId) {
  if (!a.hasAttribute("href")) return;
  const card = a.closest("[data-ns-hidden-link]");
  if (!card) return;
  const links = card.matches("a[href]") ? [card] : [...card.querySelectorAll("a[href]")];
  const blocked = links.some((link) => {
    try {
      const u = new URL(link.getAttribute("href"), location.origin);
      return siteFromHost(u.hostname) === siteId && isBlockedLink(siteId, u);
    } catch {
      return false;
    }
  });
  if (blocked) return;
  delete card.dataset.nsHiddenLink;
}

function hideShortFormLinksOnce(rootEl, effective) {
  if (!effective.enabled || !effective.hideLinks) return;

  const siteId = effective.__siteId;
  const selectors = SITE_LINK_SELECTORS[siteId];
  if (!selectors || !selectors.length) return;

  const selector = selectors.join(",");
  const links = [...(rootEl.querySelectorAll?.(selector) || [])];
  if (rootEl.matches?.(selector)) links.push(rootEl);
  if (!links.length) return;

  const cardSelectors = SITE_CARD_SELECTORS[siteId] || [];
  // A video someone sent stays in the conversation when single videos may open.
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
    if (!targetSite || targetSite !== siteId) return;

    const policy = getPolicyForUrl(siteId, u.href, u.pathname);
    if (!isBlockedLink(siteId, u) || (inMessages && policy.singleId)) return;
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

/**
 * YouTube's sidebar entry for Shorts sometimes has no address, only its label,
 * so an entry without one is recognized by its exact label.
 */
function isShortFormNavEntry(entry, rule) {
  const anchor = entry.querySelector("a[href]");
  if (anchor) return anchorMatchesHref(anchor, rule.hrefIncludes);

  const wanted = [rule.label.toLowerCase(), rule.replacement.toLowerCase()];
  for (const el of [entry, ...entry.querySelectorAll("*")]) {
    const labels = [el.getAttribute("title"), el.getAttribute("aria-label"), getDirectTextContent(el)];
    if (labels.some((text) => text && wanted.includes(text.trim().toLowerCase()))) return true;
  }
  return false;
}

function replaceLabelText(root, label, replacement) {
  if (!root || root.dataset.nsRenamed === "1") return false;
  let did = false;

  const target = String(label || "").trim().toLowerCase();
  const replacementText = String(replacement || "");

  // Check aria-label on root
  const aria = root.getAttribute("aria-label");
  if (aria && aria.trim().toLowerCase() === target) {
    root.setAttribute("aria-label", replacementText);
    did = true;
  }

  // Check title attribute
  const title = root.getAttribute("title");
  if (title && title.trim().toLowerCase() === target) {
    root.setAttribute("title", replacementText);
    did = true;
  }

  // Check anchor elements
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

  // Check text nodes in common elements - be more thorough
  const textSelectors = [
    "yt-formatted-string",
    "span",
    "div",
    "p",
    "a",
    "yt-icon-shape + span", // YouTube's new icon+label pattern
    "[class*='title']",
    "[class*='label']"
  ];
  const nodes = root.querySelectorAll(textSelectors.join(","));
  nodes.forEach((node) => {
    // Only replace if this node's direct text content matches
    // Avoid replacing parent nodes that contain matching children
    const directText = getDirectTextContent(node);
    if (directText && directText.toLowerCase() === target) {
      // Replace only the text node, not child elements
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
    // Fallback: if no text nodes but textContent matches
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

/**
 * Marks and relabels the site's own short-form navigation entry.
 * @returns {boolean} true when an entry was found
 */
function renameShortFormLabelsOnce(rootEl, effective) {
  if (!effective?.enabled || !effective.__siteId) return false;
  const rule = NAV_LABEL_RULES[effective.__siteId];
  if (!rule) return false;

  if (rule.entrySelectors?.length) {
    const selector = rule.entrySelectors.join(",");
    const nodes = new Set(rootEl?.querySelectorAll?.(selector) || []);
    const parentEntry = rootEl?.closest?.(selector);
    if (parentEntry) nodes.add(parentEntry);
    let foundEntry = false;
    nodes.forEach((entry) => {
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
  const nodes = new Set();
  if (rootEl?.matches?.(selector)) nodes.add(rootEl);
  const found = rootEl?.querySelectorAll?.(selector) || [];
  found.forEach((el) => nodes.add(el));
  nodes.forEach((anchor) => {
    if (!anchorMatchesHref(anchor, rule.hrefIncludes)) return;
    replaceLabelText(anchor, rule.label, rule.replacement);
  });
  return nodes.size > 0;
}

// ============================================================================
// MUTATION OBSERVER
// ============================================================================

function setObserverActive(active) {
  if (!active) {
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
          // Labels are often filled in after their entry was added.
          pendingMutations.push(node.parentElement);
        }
      }
    }
    if (pendingMutations.length > 0) {
      scheduleMutationFlush();
    }
  });

  // The root element, because some sites replace the body while they load.
  linkObserver.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["href"]
  });
}

// ============================================================================
// CLICK INTERCEPTION (Proactive Blocking)
// ============================================================================

function setupClickInterception() {
  // Use capture phase to intercept before SPA routers in many cases
  window.addEventListener(
    "click",
    (e) => {
      const clicked = e.target?.closest?.("a[href]");
      if (clicked) rememberCreator(getSiteId(), clicked.href);
      if (!effective?.enabled || e.defaultPrevented || e.button !== 0 ||
          e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const anchor = e.target?.closest?.("a[href]");
      if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;

      const raw = anchor.getAttribute("href") || "";
      if (!raw) return;

      // Skip relative hash links or javascript:
      if (raw.startsWith("#") || raw.startsWith("javascript:")) return;

      let u;
      try {
        u = new URL(raw, location.origin);
      } catch {
        return;
      }

      const siteId = effective.__siteId;
      const targetSite = siteFromHost(u.hostname);
      if (!targetSite || targetSite !== siteId) return;

      const policy = getPolicyForUrl(siteId, u.href, u.pathname);
      if (policy.action !== "block" || isAllowedCreator(siteId, u.href)) return;

      const decision = shouldBlockRoute(effective, policy, siteId, u.href);
      // One video on its own may open. The page itself decides once it's there.
      const mayOpen = policy.singleId && settings.singleVideos !== "off" && !singleVideos.isNext(policy.singleId);
      if (decision.block && !mayOpen) {
        debugLog("click_intercepted", { url: u.href, reason: decision.reason });

        // Prevent navigation
        e.preventDefault();
        e.stopImmediatePropagation();

        // Handle redirect or overlay
        if (decision.redirectUrl && decision.redirectUrl !== location.href) {
          if (isSafeRedirectTarget(siteId, decision.redirectUrl)) {
            // Count it
            bumpBlocked(1, siteId);
            location.assign(decision.redirectUrl);
            return;
          }
        }

        if (blockGate.shouldCount(u.href)) bumpBlocked(1, siteId);
        showBlockedOverlay(siteId, { url: u.href });
      }
    },
    true
  );
}

// ============================================================================
// MAIN APPLY LOGIC
// ============================================================================

/** Where each site's feed is, for opening it on today's minutes. */
const FEED_PATHS = {
  youtube: "/shorts",
  instagram: "/reels/",
  facebook: "/reel/",
  tiktok: "/foryou",
  snapchat: "/spotlight",
  pinterest: "/watch/",
  twitch: "/directory/all"
};

const isFeedPage = (policy) => policy.action === "block" || !!policy.hidesVideos;
const minutesLeft = () => Math.max(0, takeMinutes(allowance, minutesOn(settings), 0).leftMs - unsentMs);

/** Time runs only while the feed is open and the person can see it. */
function runClock() {
  if (clock) return;
  lastTick = Date.now();
  clock = setInterval(() => {
    const now = Date.now();
    // A computer that slept in between wasn't watched.
    if (!document.hidden) unsentMs += Math.min(now - lastTick, 2000);
    lastTick = now;
    announce(minutesLeft(), 1);
    if (minutesLeft() <= 0) {
      sendMinutes();
      watch.stop();
      applyAll();
    } else if (unsentMs >= 5000) sendMinutes();
  }, 1000);
}

/**
 * Say once that a feed is about to close.
 * @param {number} leftMs
 * @param {number} end which end this is about, so the next one is announced too
 */
function announce(leftMs, end) {
  if (leftMs > NOTICE_MS || leftMs <= 0) {
    if (noticeFor === end) noticeFor = 0;
    return;
  }
  if (noticeFor === end || document.hidden) return;
  noticeFor = end;
  // Opened with less than that left, the button already said so.
  if (leftMs > NOTICE_MS - 5000) showNotice(t("noticeMinute"));
}

function stopClock() {
  clearInterval(clock);
  clock = 0;
  sendMinutes();
}

function sendMinutes() {
  const ms = unsentMs;
  if (!ms) return;
  // Counted here at once, so nothing is free while the message is on its way.
  allowance = takeMinutes(allowance, minutesOn(settings), ms).allowance;
  unsentMs = 0;
  sendRuntimeMessage({ type: "ns.useMinutes", ms });
}

function openFeedOnMinutes(siteId, url) {
  watch.start(siteId);
  blockGate.clearHistory();
  if (url) location.assign(url);
  else applyAll();
}

/** Somewhere to go that isn't a feed. */
const INSTEAD = {
  youtube: [["goSubscriptions", "/feed/subscriptions"], ["goPlaylists", "/feed/playlists"]],
  instagram: [["goMessages", "/direct/inbox/"], ["goHome", "/"]],
  facebook: [["goGroups", "/groups/feed/"], ["goFriends", "/friends"]],
  tiktok: [["goSearch", "/search"], ["goMessages", "/messages"]],
  snapchat: [["goHome", "/"]],
  pinterest: [["goHome", "/"]]
};

/**
 * @param {string} siteId
 * @param {{ url?: string, reason?: string }} [opts] url: a link that was stopped before it opened
 */
function showBlockedOverlay(siteId, { url, reason } = {}) {
  const label = getSiteConfig(siteId)?.label || "";
  const strict = isStrict(settings);
  const minutes = minutesOn(settings);
  const timed = minutes > 0 && !strict;
  const left = timed ? minutesLeft() : 0;
  const spent = timed && left <= 0;
  const [title, body] =
    reason === "next_video" ? [t("blockNextTitle"), t("blockNextBody")]
      : reason === "limit" ? [t("blockLimitTitle"), t("blockLimitBody", [settings.singleLimit])]
        : spent ? [t("blockSpentTitle", [minutes]), t("blockSpentBody")]
          : strict ? [t("blockTitle", [label]), strictText(settings.strict)]
            : [t("blockTitle", [label]), t(siteId === "tiktok" ? "blockBodyTikTok" : "blockBody")];
  showBlockOverlay({
    title,
    body,
    own: { text: settings.blockMessage, href: settings.blockLink },
    swaps: settings.swaps,
    // Today's minutes were agreed on beforehand, so the focus lock leaves them alone. A breath is always fine.
    lock: timed && settings.lock !== "breathe" ? "off" : settings.lock,
    reason: settings.askReason,
    allowText: timed ? t("blockUseMinutes", [timeLeft(left)]) : t("blockAllow"),
    links: (INSTEAD[siteId] || []).map(([key, path]) => ({ text: t(key), href: path })),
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
      if (home !== location.href && isSafeRedirectTarget(siteId, home)) location.replace(home);
      else if (history.length > 1) history.back();
      else location.replace("about:blank");
    },
    onAllowOnce: spent || strict ? null : (why) => {
      if (timed) {
        if (why) sendRuntimeMessage({ type: "ns.noteAllowed", reason: why, planned: true });
        openFeedOnMinutes(siteId, url);
        return;
      }
      sendRuntimeMessage({ type: "ns.noteAllowed", reason: why });
      enableBypass(siteId);
      if (url) location.assign(url);
    },
    onOptions: () => {
      sendRuntimeMessage({ type: "ns.openOptions" });
    }
  });
}

/** Look again when a pause, a ten-minute allowance or the set hours end. */
function scheduleWake(siteId) {
  const now = Date.now();
  const bypassLeft = bypassManager.getRemainingMs(siteId);
  const bypassEnd = bypassLeft ? now + bypassLeft : 0;
  const times = [
    pausedUntil, pausedUntil - NOTICE_MS, bypassEnd, bypassEnd - NOTICE_MS,
    nextScheduleCheck(scheduleFor(settings, siteId)) || 0, nextScheduleCheck(settings.strict) || 0
  ].filter((time) => time > now);
  clearTimeout(wakeTimer);
  wakeAt = times.length ? Math.min(...times) : Infinity;
  if (wakeAt < Infinity) wakeTimer = setTimeout(applyAll, wakeAt - now + 50);
}

/** Leave short videos alone here for now. Ads keep their own switch. */
function standDown(siteId, reason) {
  effective = { enabled: false, __siteId: siteId, __reason: reason };
  setRootFlags(effective);
  if (reason !== "paused" && reason !== "bypass" && reason !== "minutes") clearNotice();
  setObserverActive(adsActive);
  clearBlockOverlay();
  unhidePage();
  debugLog("standing_down", { siteId, reason });
}

async function applyAll() {
  const token = ++navToken;
  const siteId = getSiteId();

  if (!siteId) {
    effective = null;
    setObserverActive(false);
    clearBlockOverlay();
    unhidePage();
    return;
  }

  scheduleWake(siteId);
  // During hours without breaks nothing that was allowed before counts.
  const strict = settings.enabled && isStrict(settings);
  const paused = !strict && pausedUntil > Date.now();

  // Ads have their own switch, apart from the short-form ones.
  adsActive = !paused && !!settings.enabled && !!settings.hideAds;
  setAdBlocking(adsActive, siteId, (amount) => bumpBlocked(amount, siteId, true));
  if (adsActive) hideLabelledAds([document]);

  // The number on the button was a pause sign.
  if (wasPaused && !paused) sendRuntimeMessage({ type: "ns.getTotals" });
  wasPaused = paused;

  if (siteId === "youtube") {
    const on = settings.enabled && !paused && isBlockingTime(settings, siteId);
    setYouTubeExtras({ home: on && settings.hideYtHome, end: on && settings.hideYtEnd, autoplay: on && settings.stopYtAutoplay });
  }

  const watching = settings.enabled && !strict && minutesOn(settings) > 0 && watch.isOn(siteId);
  if (!watching) stopClock();
  const policy = getPolicyForUrl(siteId, location.href, location.pathname);
  const bypassLeft = strict ? 0 : bypassManager.getRemainingMs(siteId);
  if (paused || bypassLeft) {
    const left = paused ? pausedUntil - Date.now() : bypassLeft;
    if (isFeedPage(policy)) announce(left, Math.round((Date.now() + left) / 1000));
    return standDown(siteId, paused ? "paused" : "bypass");
  }
  if (!isBlockingTime(settings, siteId)) return standDown(siteId, "schedule");

  if (watching) {
    if (minutesLeft() > 0 && watch.visit(siteId, isFeedPage(policy))) {
      runClock();
      return standDown(siteId, "minutes");
    }
    stopClock();
  }
  if (policy.action !== "block") singleVideos.leave();
  if (settings.enabled && await onAllowedCreator(siteId, policy)) return token === navToken ? standDown(siteId, "creator") : undefined;
  if (token !== navToken) return;
  const channelKeys = await waitForChannelKeys(settings, siteId);
  if (token !== navToken) return;

  const siteEnabled = isSiteEnabled(settings, siteId);
  const baseSettings = { ...settings, enabled: settings.enabled && siteEnabled };

  effective = resolveEffectiveSettings(baseSettings, channelKeys);
  effective.__siteId = siteId;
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

  const decision = shouldBlockRoute(effective, policy, siteId, location.href);

  let single = "";
  if (decision.block && policy.singleId && settings.singleVideos !== "off") {
    single = await singleVideos.check(policy.singleId, settings.singleVideos);
    if (token !== navToken) return;
    if (single !== "open") {
      hardHidePage();
      setObserverActive(false);
      countBlockedPage(siteId);
      showBlockedOverlay(siteId, { reason: single });
      return;
    }
  }

  if (decision.block && single !== "open") {
    // Someone with minutes to use, or words of their own to read, gets the block screen.
    if (!decision.redirectUrl && (minutesOn(settings) > 0 || settings.blockMessage || settings.blockLink || settings.swaps.length)) {
      hardHidePage();
      setObserverActive(false);
      countBlockedPage(siteId);
      showBlockedOverlay(siteId);
      return;
    }

    // Determine redirect target
    let redirectUrl = decision.redirectUrl;

    // If no conversion URL, fall back to site home
    if (!redirectUrl) {
      // Stay on the same address: some sites have one per country.
      redirectUrl = `${location.origin}/`;
    }

    // No page to send people to (TikTok's home is the feed), so block in place.
    if (!isSafeRedirectTarget(siteId, redirectUrl)) {
      hardHidePage();
      setObserverActive(false);
      countBlockedPage(siteId);
      debugLog("blocked", { siteId, reason: decision.reason, url: location.href });
      showBlockedOverlay(siteId);
      return;
    }

    // Check redirect loop protection
    if (!blockGate.canRedirect(location.href, redirectUrl)) {
      debugLog("redirect_blocked", { reason: "loop_protection", from: location.href, to: redirectUrl });
      hardHidePage();
      setObserverActive(false);
      showBlockedOverlay(siteId);
      return;
    }

    hardHidePage();
    setObserverActive(false);

    countBlockedPage(siteId);

    debugLog("blocked", { siteId, reason: decision.reason, url: location.href, redirectTo: redirectUrl });

    if (location.href !== redirectUrl) {
      clearBlockOverlay();
      location.replace(redirectUrl);
    } else {
      showBlockedOverlay(siteId);
    }
    return;
  }

  clearBlockOverlay();
  unhidePage();
  hideShortFormLinksOnce(document, effective);
  markFixed(document, fixes, siteId);
  setObserverActive(adsActive || !!fixes.hide[siteId] || (!!effective.hideLinks && siteId in SITE_LINK_SELECTORS) || siteId in NAV_LABEL_RULES);

  debugLog("allowed", { siteId, reason: decision.reason, url: location.href });
}

// ============================================================================
// DELAYED LABEL RENAME (for async-loaded sidebars)
// ============================================================================

let labelRenameAttempts = 0;
const MAX_LABEL_RENAME_ATTEMPTS = 10;
const LABEL_RENAME_DELAYS = [100, 300, 500, 1000, 1500, 2000, 3000, 4000, 5000, 7000];

function scheduleDelayedLabelRename() {
  labelRenameAttempts = 0;
  attemptLabelRename();
}

function attemptLabelRename() {
  if (labelRenameAttempts >= MAX_LABEL_RENAME_ATTEMPTS) return;
  if (!effective?.enabled) return;

  const delay = LABEL_RENAME_DELAYS[labelRenameAttempts] || 1000;
  labelRenameAttempts++;

  setTimeout(() => {
    if (!effective?.enabled) return;

    // Keep trying until the sidebar has loaded.
    if (!renameShortFormLabelsOnce(document, effective)) attemptLabelRename();
  }, delay);
}

// ============================================================================
// BYPASS CONTROLS
// ============================================================================

function enableBypass(siteId, durationMs = 10 * 60 * 1000) {
  bypassManager.enable(siteId, durationMs);
  blockGate.clearHistory();
  applyAll();
}

function disableBypass(siteId) {
  bypassManager.disable(siteId);
  applyAll();
}

// ============================================================================
// ENTRY POINT
// ============================================================================

function useFixes(stored) {
  fixes = settings.quickFixes && stored ? parseFixes(stored) : NO_FIXES;
  routeCache.clear();
  for (const el of document.querySelectorAll("[data-ns-fixed]")) el.removeAttribute("data-ns-fixed");
}

export async function start() {
  const siteId = getSiteId();
  if (siteId) {
    singleVideos.startPage(location.hostname);
    const policy = getPolicyForUrl(siteId, location.href, location.pathname);
    if (policy.action === "block" && !bypassManager.isActive(siteId)) {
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

  // On a new day this starts the counts, and the number on the button, at zero.
  sendRuntimeMessage({ type: "ns.getTotals" });

  scheduleRouteCheck = createDebounced(() => applyAll(), ROUTE_DEBOUNCE_MS);
  await applyAll();

  hookSpaNavigation(scheduleRouteCheck);
  // Timers stand still while a computer sleeps.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && Date.now() >= wakeAt) applyAll();
    if (document.hidden) sendMinutes();
  });
  window.addEventListener("pagehide", sendMinutes);
  setupClickInterception();

  // YouTube loads sidebar asynchronously - schedule delayed label checks
  if (siteId === "youtube") {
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
        const siteId = getSiteId();
        const creator = findCreator(siteId, location.href);
        sendResponse({ ok: true, channelKeys: creator ? [creator] : getChannelKeys(siteId) });
        return;
      }

      if (type === "ns.getState") {
        sendResponse({ ok: true, bypassMs: bypassManager.getRemainingMs(getSiteId()), watching: !!clock });
        return;
      }

      if (type === "ns.openFeed") {
        const siteId = getSiteId();
        if (isStrict(settings) || minutesLeft() <= 0) return sendResponse({ ok: false });
        const here = isFeedPage(getPolicyForUrl(siteId, location.href, location.pathname));
        sendResponse({ ok: true });
        openFeedOnMinutes(siteId, here ? "" : `${location.origin}${FEED_PATHS[siteId] || "/"}`);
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
