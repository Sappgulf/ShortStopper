/**
 * Ad blocking on the supported sites. It works only on the page that is
 * already open: it hides elements the site itself labels as ads, and speeds
 * through YouTube's video ads. It blocks no requests and loads no lists.
 *
 * A creator's own content is never touched. "Paid partnership" posts, merch
 * shelves and sponsor reads inside a video all stay.
 */
import { setRootMarks } from "../ui/root_flags.js";

const AD_MARK = "data-ns-ad";
const SKIP_MARK = "data-ns-skipping-ad";

// The label each site puts on an ad, in the site's most used languages.
// A label counts only when it is the whole text.
const AD_LABELS = new Set([
  "ad", "sponsored", "promoted",
  "anuncio", "publicidad", "patrocinado", "promocionado",
  "sponsorisé", "sponsorisée", "publicité",
  "anzeige", "gesponsert",
  "sponsorizzato", "annuncio",
  "publicidade", "promovido",
  "gesponsord", "advertentie",
  "sponsorowane", "reklama", "sponsrad", "sponset", "sponsoreret",
  "sponsorlu", "реклама", "広告", "광고", "赞助内容", "贊助", "广告", "廣告", "إعلان", "مُموَّل", "ممول", "प्रायोजित"
]);

/**
 * cards: one post or result. labels: where its ad label can stand.
 * before: a label after this element is in the post's own text, so it doesn't count.
 * ignore: a label inside this element is a person's name or words.
 */
const AD_RULES = {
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

let active = false;
let siteId = "";

function isAdLabel(text) {
  const clean = String(text || "").replace(/[\s\u00a0\u200b-\u200f·•]+/g, " ").trim().toLowerCase();
  return clean.length > 0 && clean.length < 24 && AD_LABELS.has(clean);
}

/**
 * The text a person sees. Facebook splits its label into single letters, mixes
 * in hidden ones and puts them in order with CSS.
 */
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
  return parts.map((part, at) => ({ ...part, at }))
    .sort((a, b) => a.order - b.order || a.at - b.at)
    .map((part) => part.text)
    .join("");
}

function labelTexts(el) {
  const texts = [el.getAttribute("aria-label"), seenText(el)];
  const named = [el, ...el.querySelectorAll("[aria-labelledby]")]
    .flatMap((node) => (node.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean));
  for (const id of named) texts.push(document.getElementById(id)?.textContent);
  // A label drawn as a picture points to its text elsewhere on the page.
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

/**
 * Hide the posts and results that carry the site's own ad label.
 * @param {Iterable<Element | Document>} roots
 */
export function hideLabelledAds(roots) {
  const rule = active && AD_RULES[siteId];
  if (!rule) return;
  const cards = new Set();
  for (const root of roots) {
    for (const card of root.querySelectorAll?.(rule.cards) || []) cards.add(card);
    const outer = root.closest?.(rule.cards);
    if (outer) cards.add(outer);
  }
  for (const card of cards) {
    if (isAdCard(card, rule)) card.setAttribute(AD_MARK, "");
    else card.removeAttribute(AD_MARK);
  }
}

// ----------------------------------------------------------------------------
// YouTube video ads
// ----------------------------------------------------------------------------

const AD_SPEED = 16;
const COVER_LIMIT_MS = 8000;

/** @type {WeakMap<HTMLVideoElement, { rate: number, muted: boolean, src: string, since: number, soughtAt: number, watcher: MutationObserver }>} */
const speeding = new WeakMap();
let listening = false;

/** Seconds left as the ad itself shows them, or null. */
function shownSecondsLeft(player) {
  const times = [];
  for (const el of player.querySelectorAll(".video-ads *, .ytp-ad-module *")) {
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
  // When the ad was part of the same stream, stay where it ended: sound already
  // queued at high speed would otherwise swallow the video's first seconds.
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
    // Normal speed and sound come back the moment the ad is over.
    const watcher = new MutationObserver(() => {
      const current = speeding.get(video);
      if (current && !isInAd(player)) finishAd(player, video, current);
    });
    state = { rate: video.playbackRate, muted: video.muted, src: video.currentSrc, since: Date.now(), soughtAt: 0, watcher };
    speeding.set(video, state);
    watcher.observe(player, { attributes: true, attributeFilter: ["class"] });
  }

  // If an ad holds on, show it with the site's own controls instead of a covered player.
  if (Date.now() - state.since < COVER_LIMIT_MS) player.setAttribute(SKIP_MARK, "");
  else player.removeAttribute(SKIP_MARK);

  if (!video.muted) video.muted = true;
  if (video.playbackRate !== AD_SPEED) video.playbackRate = AD_SPEED;

  // Jump to the end only when the time shown on the ad matches this video, so
  // the jump can never land in the video the person came to watch.
  const left = shownSecondsLeft(player);
  const real = video.duration - video.currentTime;
  if (left !== null && Number.isFinite(real) && real > 1 && Math.abs(real - left) <= 2 && Date.now() - state.soughtAt > 1000) {
    state.soughtAt = Date.now();
    video.currentTime = video.duration;
  }

  player.querySelector(".ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button")?.click();
}

const PLAYER_EVENTS = ["loadedmetadata", "playing", "timeupdate", "ended"];

/**
 * @param {boolean} on
 * @param {string} site
 */
export function setAdBlocking(on, site) {
  active = on;
  siteId = site;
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
