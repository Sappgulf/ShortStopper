import { DEFAULT_LOCAL_STATE, DEFAULT_SETTINGS } from "../../storage/settings.js";
import {
  addRuntimeMessageListener,
  getLocal,
  getRuntimeId,
  getSync,
  openOptionsPage,
  setBadgeBackgroundColor,
  setBadgeText,
  setLocal,
  setSync
} from "../../platform/chrome.js";
import {
  getMessageType,
  parseBumpBlockedPayload,
  SERVICE_WORKER_MESSAGE_TYPES
} from "../../platform/messages.js";
import {
  bumpAdsLocal,
  bumpBlockedLocal,
  ensureSettingsDefaults,
  ensureTodayLocal,
  getLocalState,
  removeRetiredData,
  resetTodayLocal
} from "./storage.js";
import { adsInDay } from "../../storage/stats.js";

/** Today's two counts. Ads are never part of the short-video total. */
function todayCounts(local) {
  return {
    blockedTotal: local.blockedTotal || 0,
    adsTotal: adsInDay(local.stats?.days?.[local.blockedDate]),
    blockedDate: local.blockedDate || ""
  };
}

/** The badge shows everything stopped today: short videos and ads together. */
async function showCounts(local) {
  const { blockedTotal, adsTotal } = todayCounts(local);
  await setBadge(blockedTotal + adsTotal);
}

async function setBadge(total) {
  const text = total <= 0 ? "" : total > 999 ? "999+" : String(total);
  await setBadgeText(text);
  await setBadgeBackgroundColor("#166534");
}

chrome.runtime.onInstalled.addListener(async () => {
  const currentSync = await getSync(null);
  if (!currentSync || Object.keys(currentSync).length === 0) await setSync(DEFAULT_SETTINGS);
  else await ensureSettingsDefaults();

  const currentLocal = await getLocal(null);
  if (!currentLocal || Object.keys(currentLocal).length === 0) await setLocal(DEFAULT_LOCAL_STATE);

  await removeRetiredData();
  const ensured = await ensureTodayLocal();
  await showCounts(ensured.state);
});

// A new day starts at zero, also when the browser was closed at midnight.
chrome.runtime.onStartup?.addListener(async () => {
  await showCounts((await ensureTodayLocal()).state);
});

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
    return type === "ns.getStats"
      ? { ok: true, stats: local.stats || { days: {} } }
      : { ok: true, ...todayCounts(local) };
  }

  if (type === "ns.resetToday") {
    await resetTodayLocal();
    await setBadge(0);
    return { ok: true };
  }

  if (type === "ns.openOptions") {
    await openOptionsPage();
    return { ok: true };
  }

  return null;
}

// Handle one message at a time, so two tabs can't overwrite each other's counts.
let queue = Promise.resolve();

addRuntimeMessageListener((msg, sender, sendResponse) => {
  if (!sender?.id || sender.id !== getRuntimeId()) return false;
  queue = queue.then(() => handleMessage(msg)).then(sendResponse, () => sendResponse(null));
  return true;
});
