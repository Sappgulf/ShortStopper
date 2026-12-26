import { getLocal, getSync, removeLocal, removeSync, setLocal, setSync } from "../../platform/chrome.js";
import {
  DEFAULT_LOCAL_STATE,
  DEFAULT_SETTINGS,
  MAX_DAYS,
  RETIRED_LOCAL_KEYS,
  RETIRED_SYNC_KEYS,
  SYNC_KEYS,
  mergeDefaults,
  packSettings,
  unpackSettings
} from "../../storage/settings.js";
import { minutesOn, takeMinutes, takeSingle } from "../../policy/time_policy.js";
import { bumpAds, bumpBlocked, ensureTodayState, keepSiteCountsOnly, markOldCounting, noteAllowed, resetToday, todayKey } from "../../storage/stats.js";

export async function getSettings() {
  return unpackSettings(await getSync(SYNC_KEYS));
}

/**
 * Save some settings. Throws when Chrome can't store them, so a page can say so.
 * @param {Partial<import("../../storage/settings.js").Settings>} patch
 */
export async function saveSettings(patch) {
  const { set, remove } = packSettings(patch);
  await setSync(set);
  if (remove.length) await removeSync(remove);
}

export async function ensureSettingsDefaults() {
  const current = (await getSync(null)) || {};
  const missing = Object.entries(DEFAULT_SETTINGS).filter(([key]) => !(key in current));
  if (missing.length) await setSync(Object.fromEntries(missing));
}

export async function getLocalState() {
  const s = await getLocal(DEFAULT_LOCAL_STATE);
  return mergeDefaults(DEFAULT_LOCAL_STATE, s);
}

export async function setLocalState(nextState) {
  await setLocal({
    blockedDate: nextState.blockedDate,
    blockedTotal: nextState.blockedTotal,
    stats: nextState.stats
  });
}

export async function ensureTodayLocal(date = new Date()) {
  const local = await getLocalState();
  const ensured = ensureTodayState(local, date, MAX_DAYS);
  if (ensured.didReset) await setLocalState(ensured.state);
  return ensured;
}

export async function bumpBlockedLocal(amount = 1, sourceKey = null, date = new Date()) {
  const local = await getLocalState();
  const res = bumpBlocked(local, { amount, sourceKey, date, maxDays: MAX_DAYS });
  await setLocalState(res.state);
  return res;
}

export async function bumpAdsLocal(amount = 1, sourceKey = null, date = new Date()) {
  const res = bumpAds(await getLocalState(), { amount, sourceKey, date, maxDays: MAX_DAYS });
  await setLocalState(res.state);
  return res;
}

export async function resetTodayLocal(date = new Date()) {
  const local = await getLocalState();
  const res = resetToday(local, date, MAX_DAYS);
  await setLocalState(res.state);
  return res;
}

/** Remove data that only older versions used, and mark counts made the old way. */
export async function removeRetiredData() {
  await removeSync(RETIRED_SYNC_KEYS);
  await removeLocal(RETIRED_LOCAL_KEYS);
  const local = await getLocalState();
  const stats = markOldCounting(keepSiteCountsOnly(local.stats));
  // Days without a break are only known from the day this began to be noted.
  stats.since ||= todayKey();
  await setLocal({ stats });
}

/** Note that blocking was let go of today: a pause, or "allow for 10 minutes". */
export async function noteAllowedLocal(reason = "", planned = false, date = new Date()) {
  const res = noteAllowed(await getLocalState(), date, MAX_DAYS, reason, planned);
  await setLocalState(res.state);
}

/** Take one of today's single videos. Only the number is kept, not which video. */
export async function useSingleLocal(date = new Date()) {
  const { singleLimit } = await getSettings();
  const res = takeSingle((await getLocal("singles"))?.singles, singleLimit, date);
  await setLocal({ singles: res.singles });
  return { ok: res.ok, left: res.left };
}

/** Use some of today's minutes. Only the time is kept, not what was watched. */
export async function useMinutesLocal(ms, date = new Date()) {
  const minutes = minutesOn(await getSettings(), date);
  const res = takeMinutes((await getLocal("allowance"))?.allowance, minutes, ms, date);
  if (ms) await setLocal({ allowance: res.allowance });
  return { leftMs: res.leftMs };
}
