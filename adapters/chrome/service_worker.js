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
  bumpBlockedLocal,
  ensureSettingsDefaults,
  ensureTodayLocal,
  getLocalState,
  removeRetiredData,
  resetTodayLocal
} from "./storage.js";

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
  await setBadge(ensured.state.blockedTotal || 0);
});

async function handleMessage(msg) {
  const type = getMessageType(msg, SERVICE_WORKER_MESSAGE_TYPES);
  if (!type) return null;

  if (type === "ns.bumpBlocked") {
    const { amount, sourceKey } = parseBumpBlockedPayload(msg);
    const res = await bumpBlockedLocal(amount, sourceKey);
    await setBadge(res.total || 0);
    return { ok: true, total: res.total || 0 };
  }

  if (type === "ns.getTotals" || type === "ns.getStats") {
    const ensured = await ensureTodayLocal();
    const local = ensured.state || (await getLocalState());
    await setBadge(local.blockedTotal || 0);
    return type === "ns.getStats"
      ? { ok: true, stats: local.stats || { days: {} } }
      : { ok: true, blockedTotal: local.blockedTotal || 0, blockedDate: local.blockedDate || "" };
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
