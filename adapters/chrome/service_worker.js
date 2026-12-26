import { DEFAULT_LOCAL_STATE, SITES } from "../../storage/settings.js";
import {
  addAccessChangeListener,
  addRuntimeMessageListener,
  addCommandListener,
  addStorageChangeListener,
  createTab,
  getLocal,
  getRuntimeId,
  getRuntimeUrl,
  openOptionsPage,
  openPopup,
  setBadgeBackgroundColor,
  setBadgeText,
  setLocal
} from "../../platform/chrome.js";
import {
  getMessageType,
  parseBumpBlockedPayload,
  parseNoteAllowed,
  parseUsedMs,
  SERVICE_WORKER_MESSAGE_TYPES
} from "../../platform/messages.js";
import {
  bumpAdsLocal,
  bumpBlockedLocal,
  ensureSettingsDefaults,
  ensureTodayLocal,
  getLocalState,
  getSettings,
  noteAllowedLocal,
  removeRetiredData,
  resetTodayLocal,
  useMinutesLocal,
  useSingleLocal
} from "./storage.js";
import { updateFixes } from "./fixes.js";
import { matchOptionalSites } from "./optional_sites.js";
import { adsInDay } from "../../storage/stats.js";
import { isStrict, pauseEnd } from "../../policy/time_policy.js";

/** Today's two counts. Ads are never part of the short-video total. */
function todayCounts(local) {
  return {
    blockedTotal: local.blockedTotal || 0,
    adsTotal: adsInDay(local.stats?.days?.[local.blockedDate]),
    blockedDate: local.blockedDate || ""
  };
}

/** The badge shows everything stopped today: short videos and ads together. During a pause, two bars. */
async function showCounts(local) {
  const { blockedTotal, adsTotal } = todayCounts(local);
  if ((await getLocal("pausedUntil"))?.pausedUntil > Date.now() && !isStrict(await getSettings())) return setBadgeText("II");
  await setBadge(blockedTotal + adsTotal);
}

async function setBadge(total) {
  const text = total <= 0 ? "" : total > 999 ? "999+" : String(total);
  await setBadgeText(text);
  await setBadgeBackgroundColor("#1d4a37");
}

// One at a time: a click changes a setting and Chrome's access at almost the same moment.
let matching = Promise.resolve();
const updateSites = () => (matching = matching.then(matchOptionalSites).catch(() => {}));
let fixing = Promise.resolve();
const checkFixes = () => (fixing = fixing.then(() => updateFixes()).catch(() => {}));
addAccessChangeListener(updateSites);
addStorageChangeListener((changes, area) => {
  if (area === "local" && changes.pausedUntil) ensureTodayLocal().then(({ state }) => showCounts(state));
  if (area === "sync" && SITES.some((site) => site.origin && site.key in changes)) updateSites();
  if (area === "sync" && changes.quickFixes) checkFixes();
});

chrome.runtime.onInstalled.addListener(async (details) => {
  await ensureSettingsDefaults();
  await updateSites();

  const currentLocal = await getLocal(null);
  if (!currentLocal || Object.keys(currentLocal).length === 0) await setLocal(DEFAULT_LOCAL_STATE);

  await removeRetiredData();
  const ensured = await ensureTodayLocal();
  await showCounts(ensured.state);
  if (details?.reason === "install") await createTab({ url: getRuntimeUrl("adapters/chrome/welcome/welcome.html") });
});

// A new day starts at zero, also when the browser was closed at midnight.
chrome.runtime.onStartup?.addListener(async () => {
  await updateSites();
  await showCounts((await ensureTodayLocal()).state);
});

/** The block screen sits on a website, which can't load the extension's files itself. */
async function readFont(name) {
  const bytes = new Uint8Array(await (await fetch(getRuntimeUrl(`assets/fonts/${name}.woff2`))).arrayBuffer());
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

async function handleMessage(msg) {
  const type = getMessageType(msg, SERVICE_WORKER_MESSAGE_TYPES);
  if (!type) return null;

  if (type === "ns.bumpBlocked") {
    const { amount, sourceKey, isAd } = parseBumpBlockedPayload(msg);
    const { state } = isAd ? await bumpAdsLocal(amount, sourceKey) : await bumpBlockedLocal(amount, sourceKey);
    await showCounts(state);
    const { blockedTotal, adsTotal } = todayCounts(state);
    return { ok: true, total: blockedTotal, adsTotal };
  }

  if (type === "ns.getTotals" || type === "ns.getStats") {
    const ensured = await ensureTodayLocal();
    const local = ensured.state || (await getLocalState());
    await showCounts(local);
    void checkFixes(); // a page was opened: a good moment to see if a day has gone by
    return type === "ns.getStats"
      ? { ok: true, stats: local.stats || { days: {} } }
      : { ok: true, ...todayCounts(local) };
  }

  if (type === "ns.resetToday") {
    await resetTodayLocal();
    await setBadge(0);
    return { ok: true };
  }

  if (type === "ns.useSingle") return useSingleLocal();

  if (type === "ns.noteAllowed") {
    const { reason, planned } = parseNoteAllowed(msg);
    await noteAllowedLocal(reason, planned);
    return { ok: true };
  }

  if (type === "ns.useMinutes") return useMinutesLocal(parseUsedMs(msg));

  if (type === "ns.getFonts") return Promise.all(["board", "text"].map(readFont));

  if (type === "ns.openOptions") {
    await openOptionsPage();
    return { ok: true };
  }

  return null;
}

// Handle one message at a time, so two tabs can't overwrite each other's counts.
let queue = Promise.resolve();

/** The keyboard shortcut. Pausing with a question or the focus lock on needs the popup. */
async function togglePause() {
  const settings = await getSettings();
  if (!settings.enabled) return;
  if (isStrict(settings)) return openPopup();
  if ((await getLocal("pausedUntil"))?.pausedUntil > Date.now()) return setLocal({ pausedUntil: 0 });
  if (settings.lock !== "off" || settings.askReason) return openPopup();
  await setLocal({ pausedUntil: pauseEnd("10min") });
  await noteAllowedLocal();
}
addCommandListener((command) => {
  if (command === "toggle-pause") queue = queue.then(togglePause).catch(() => {});
});

addRuntimeMessageListener((msg, sender, sendResponse) => {
  if (!sender?.id || sender.id !== getRuntimeId()) return false;
  queue = queue.then(() => handleMessage(msg)).then(sendResponse, () => sendResponse(null));
  return true;
});
